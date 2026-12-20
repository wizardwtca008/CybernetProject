import { useEffect, useState } from 'react';
import { ExternalLink, Copy, Check, CheckCircle2, MessageSquare, ThumbsUp, ThumbsDown } from 'lucide-react';
import { api } from '../api';
import type {
  CompanySettings,
  Lead,
  Proposal,
  ProposalMessage,
  ProposalTemplate,
  User,
  WhatsAppStatus,
} from '../types';
import { buildWhatsAppUrl, formatDateTime, getWaStatusColor, interpolateTemplate } from '../utils/format';
import { btnSecondaryCls, btnWhatsAppCls, FormField, inputCls, Modal } from '../components/UI';

export function WhatsAppModal({
  open,
  proposal,
  lead,
  templates,
  user,
  settings,
  onClose,
  onUpdated,
  onNotify,
}: {
  open: boolean;
  proposal: Proposal | null;
  lead?: Lead | null;
  templates: ProposalTemplate[];
  user: User;
  settings: CompanySettings;
  onClose: () => void;
  onUpdated: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [templateId, setTemplateId] = useState('');
  const [phone, setPhone] = useState('');
  const [messageText, setMessageText] = useState('');
  const [copied, setCopied] = useState(false);
  const [messages, setMessages] = useState<ProposalMessage[]>([]);
  const [statusNotes, setStatusNotes] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !proposal) return;
    const defTpl = templates.find((t) => t.isDefault) || templates[0];
    setTemplateId(defTpl?.id || '');
    setPhone(proposal.whatsappNumber || lead?.whatsappNumber || '');
    if (defTpl) {
      setMessageText(interpolateTemplate(defTpl.body, { proposal, city: lead?.city, employee: user, settings }));
    }
    api<{ messages: ProposalMessage[] }>(`/api/proposals/${proposal.id}/messages`)
      .then((res) => setMessages(res.messages))
      .catch(() => setMessages([]));
  }, [open, proposal, lead, templates, user, settings]);

  function handleTemplateChange(tid: string) {
    setTemplateId(tid);
    const tpl = templates.find((t) => t.id === tid);
    if (tpl && proposal) {
      setMessageText(interpolateTemplate(tpl.body, { proposal, city: lead?.city, employee: user, settings }));
    }
  }

  function copyMessage() {
    navigator.clipboard?.writeText(messageText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  async function openWhatsAppAndLog() {
    if (!proposal) return;
    setBusy(true);
    try {
      const url = buildWhatsAppUrl(phone, messageText);
      const res = await api<{ message: ProposalMessage }>(`/api/proposals/${proposal.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ templateId, whatsappNumber: phone, messageText }),
      });
      setMessages((prev) => [res.message, ...prev]);
      // Open wa.me link via anchor click (safe inside sandboxed preview)
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
      onNotify(
        'info',
        'WhatsApp link opened. Message is NOT marked sent yet—please confirm manually after sending inside WhatsApp.'
      );
      onUpdated();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to log WhatsApp link open.');
    } finally {
      setBusy(false);
    }
  }

  async function updateMsgStatus(msgId: string, whatsappStatus: WhatsAppStatus) {
    setBusy(true);
    try {
      const res = await api<{ message: ProposalMessage }>(`/api/messages/${msgId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ whatsappStatus, notes: statusNotes }),
      });
      setMessages((prev) => prev.map((m) => (m.id === msgId ? res.message : m)));
      setStatusNotes('');
      onNotify('success', `Updated status to "${whatsappStatus}".`);
      onUpdated();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setBusy(false);
    }
  }

  if (!proposal) return null;
  const latestMsg = messages[0];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Send WhatsApp Proposal · ${proposal.proposalCode}`}
      subtitle={`Recipient: ${proposal.businessName} (${proposal.ownerName}) · Current Status: ${proposal.whatsappStatus}`}
      maxWidth="max-w-3xl"
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondaryCls}>Close</button>
          <button type="button" onClick={copyMessage} className={btnSecondaryCls}>
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy Text'}
          </button>
          <button type="button" disabled={busy || !phone.trim()} onClick={() => void openWhatsAppAndLog()} className={btnWhatsAppCls}>
            <ExternalLink className="h-3.5 w-3.5" /> Open WhatsApp (wa.me)
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          Opening WhatsApp does <strong>not</strong> automatically mark the message as delivered or sent. Use the manual tracking controls below after confirming delivery in WhatsApp.
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="WhatsApp Number" required>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className={`${inputCls} font-mono`} />
          </FormField>
          <FormField label="Message Template">
            <select value={templateId} onChange={(e) => handleTemplateChange(e.target.value)} className={inputCls}>
              {templates.filter((t) => t.active).map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </FormField>
        </div>

        <FormField label="Editable Message Preview">
          <textarea
            rows={10}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            className={`${inputCls} font-sans text-xs leading-relaxed`}
          />
        </FormField>

        {/* Honest Manual Status Controls */}
        {latestMsg && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-900">Manual Delivery &amp; Outcome Tracking</span>
              <span className={`font-semibold ${getWaStatusColor(latestMsg.whatsappStatus)}`}>
                {latestMsg.whatsappStatus}
              </span>
            </div>
            <input
              value={statusNotes}
              onChange={(e) => setStatusNotes(e.target.value)}
              placeholder="Optional note (e.g., client asked for sample links, confirmed sent at 4:15 PM)..."
              className={`${inputCls} text-xs`}
            />
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => void updateMsgStatus(latestMsg.id, 'Message Sent (Confirmed)')} className={btnWhatsAppCls}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Sent
              </button>
              <button type="button" disabled={busy} onClick={() => void updateMsgStatus(latestMsg.id, 'Reply Received')} className={btnSecondaryCls}>
                <MessageSquare className="h-3.5 w-3.5 text-blue-700" /> Reply Received
              </button>
              <button type="button" disabled={busy} onClick={() => void updateMsgStatus(latestMsg.id, 'Proposal Accepted')} className={btnSecondaryCls}>
                <ThumbsUp className="h-3.5 w-3.5 text-emerald-700" /> Accepted
              </button>
              <button type="button" disabled={busy} onClick={() => void updateMsgStatus(latestMsg.id, 'Proposal Rejected')} className={btnSecondaryCls}>
                <ThumbsDown className="h-3.5 w-3.5 text-rose-700" /> Rejected
              </button>
            </div>
          </div>
        )}

        {messages.length > 0 && (
          <div className="border-t border-slate-200 pt-3">
            <h3 className="text-xs font-semibold text-slate-800 mb-2">Sending Log ({messages.length})</h3>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {messages.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-white px-3 py-2 text-[11px]">
                  <div>
                    <span className={`font-semibold ${getWaStatusColor(m.whatsappStatus)}`}>{m.whatsappStatus}</span>
                    <span className="ml-2 font-mono text-slate-500">→ {m.whatsappNumber}</span>
                    {m.notes && <div className="text-slate-500 mt-0.5">{m.notes}</div>}
                  </div>
                  <span className="font-mono text-slate-400">{formatDateTime(m.updatedAt)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
