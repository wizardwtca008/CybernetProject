import { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { Download, Upload, FileCode2, FolderArchive, Check, Copy } from 'lucide-react';
import { api, downloadProtectedFile } from '../api';
import type { Client, Lead, Proposal } from '../types';
import { exportRowsToCsv } from '../utils/format';
import { btnPrimaryCls, btnSecondaryCls } from '../components/UI';

interface PhpFileEntry {
  path: string;
  description: string;
  content: string;
}

export function ImportExportPage({
  onGoUpload,
  onNotify,
}: {
  onGoUpload: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [phpFiles, setPhpFiles] = useState<PhpFileEntry[]>([]);
  const [selectedFile, setSelectedFile] = useState<PhpFileEntry | null>(null);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api<{ files: PhpFileEntry[] }>('/api/php-package/files')
      .then((res) => {
        setPhpFiles(res.files);
        setSelectedFile(res.files[0] || null);
      })
      .catch(() => {});
  }, []);

  async function exportDataset(kind: 'leads' | 'proposals' | 'clients', format: 'csv' | 'xlsx') {
    try {
      let rows: Record<string, unknown>[] = [];
      if (kind === 'leads') {
        const res = await api<{ leads: Lead[] }>('/api/leads');
        rows = res.leads.map((l) => ({
          LeadID: l.leadCode,
          BusinessName: l.businessName,
          OwnerName: l.ownerName,
          Mobile: l.mobile,
          WhatsApp: l.whatsappNumber,
          Email: l.email || '',
          Category: l.category,
          City: l.city,
          State: l.state,
          PIN: l.pinCode || '',
          Source: l.source,
          Status: l.status,
          GBP: l.profile.gbpAvailable,
          Website: l.profile.websiteAvailable,
          NextFollowup: l.nextFollowupDate || '',
          Remarks: l.remarks || '',
        }));
      } else if (kind === 'proposals') {
        const res = await api<{ proposals: Proposal[] }>('/api/proposals');
        rows = res.proposals.map((p) => ({
          ProposalID: p.proposalCode,
          Version: p.version,
          BusinessName: p.businessName,
          OwnerName: p.ownerName,
          WhatsApp: p.whatsappNumber,
          Services: p.items.map((i) => `${i.serviceName} (${i.planName})`).join('; '),
          Subtotal: p.subtotal,
          Discount: p.discountTotal,
          Tax: p.taxTotal,
          FinalAmount: p.finalAmount,
          Status: p.status,
          WhatsAppStatus: p.whatsappStatus,
          ValidUntil: p.validUntil,
        }));
      } else {
        const res = await api<{ clients: Client[] }>('/api/clients');
        rows = res.clients.map((c) => ({
          ClientID: c.clientCode,
          BusinessName: c.businessName,
          OwnerName: c.ownerName,
          Mobile: c.mobile,
          City: c.city,
          Services: c.selectedServices.join('; '),
          DealAmount: c.dealAmount,
          PaidAmount: c.paidAmount,
          PaymentStatus: c.paymentStatus,
          ProjectStatus: c.projectStatus,
          ConversionDate: c.conversionDate,
        }));
      }
      if (!rows.length) {
        onNotify('info', `No ${kind} records found to export.`);
        return;
      }
      if (format === 'csv') {
        exportRowsToCsv(`cybernet_${kind}.csv`, rows);
      } else {
        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, kind);
        XLSX.writeFile(wb, `cybernet_${kind}.xlsx`);
      }
      onNotify('success', `Exported ${rows.length} ${kind} record(s).`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Export failed.');
    }
  }

  async function downloadPhpZip() {
    setDownloadingZip(true);
    try {
      await downloadProtectedFile('/api/php-package/download', 'cybernet-crm-php-mysql.zip');
      onNotify('success', 'Downloaded Hostinger-ready PHP 8+ / MySQL package (.zip).');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'ZIP download failed.');
    } finally {
      setDownloadingZip(false);
    }
  }

  function copyCode() {
    if (!selectedFile) return;
    navigator.clipboard?.writeText(selectedFile.content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Import / Export &amp; Hostinger Deployment</h1>
        <p className="text-xs text-slate-500">Export live CRM datasets or download the complete Core PHP 8+ / MySQL PDO package for Hostinger Shared Hosting.</p>
      </div>

      {/* CRM Data Import / Export */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Bulk Import Leads</h2>
            <p className="mt-1 text-xs text-slate-500">Upload CSV or Excel sheets with preview and duplicate detection.</p>
          </div>
          <button type="button" onClick={onGoUpload} className={btnPrimaryCls}>
            <Upload className="h-3.5 w-3.5" /> Open Importer
          </button>
        </div>

        {(['leads', 'proposals', 'clients'] as const).map((kind) => (
          <div key={kind} className="rounded-lg border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold capitalize text-slate-900">Export {kind}</h2>
              <p className="mt-1 text-xs text-slate-500">Download current {kind} table in CSV or Excel format.</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => void exportDataset(kind, 'csv')} className={`${btnSecondaryCls} flex-1`}>
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
              <button type="button" onClick={() => void exportDataset(kind, 'xlsx')} className={`${btnSecondaryCls} flex-1`}>
                <Download className="h-3.5 w-3.5" /> Excel
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Hostinger PHP 8+ / MySQL Package */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <FolderArchive className="h-4 w-4 text-blue-700" />
              Hostinger PHP 8+ / MySQL (PDO) Source Package
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Includes complete 23-table <code className="font-mono">database/schema.sql</code>, <code className="font-mono">install.php</code>, PDO helpers, CSRF/XSS security, <code className="font-mono">.htaccess</code>, and deployment README.
            </p>
          </div>
          <button type="button" disabled={downloadingZip} onClick={() => void downloadPhpZip()} className={btnPrimaryCls}>
            <Download className="h-3.5 w-3.5" /> {downloadingZip ? 'Preparing ZIP...' : 'Download PHP/MySQL ZIP'}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[420px]">
          <div className="border-b border-slate-200 lg:border-b-0 lg:border-r lg:col-span-4 max-h-[480px] overflow-y-auto divide-y divide-slate-100">
            {phpFiles.map((f) => {
              const active = selectedFile?.path === f.path;
              return (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => setSelectedFile(f)}
                  className={`flex w-full items-start gap-2.5 px-4 py-2.5 text-left transition-colors ${
                    active ? 'bg-blue-50 text-blue-900' : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <FileCode2 className="h-3.5 w-3.5 mt-0.5 shrink-0 text-slate-400" />
                  <div className="min-w-0">
                    <div className="truncate font-mono text-[11px] font-medium">{f.path}</div>
                    <div className="truncate text-[10px] text-slate-500">{f.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="lg:col-span-8 flex flex-col bg-slate-50">
            {selectedFile && (
              <>
                <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5">
                  <span className="font-mono text-xs font-medium text-slate-800 truncate">{selectedFile.path}</span>
                  <button type="button" onClick={copyCode} className={btnSecondaryCls}>
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre className="flex-1 overflow-auto p-4 font-mono text-[11px] leading-relaxed text-slate-800 max-h-[430px]">
                  {selectedFile.content}
                </pre>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
