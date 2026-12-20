import React, { useEffect, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, Download, CheckCircle2, AlertCircle, History } from 'lucide-react';
import { api } from '../api';
import type { ImportHistory, User } from '../types';
import { exportRowsToCsv, formatDateTime } from '../utils/format';
import { btnPrimaryCls, btnSecondaryCls, FormField, inputCls } from '../components/UI';

const FIELD_MAP: Record<string, string> = {
  'business name': 'businessName',
  business_name: 'businessName',
  businessname: 'businessName',
  company: 'businessName',
  'owner name': 'ownerName',
  owner_name: 'ownerName',
  ownername: 'ownerName',
  owner: 'ownerName',
  'mobile number': 'mobile',
  mobile: 'mobile',
  phone: 'mobile',
  'alternate mobile number': 'altMobile',
  alt_mobile: 'altMobile',
  altmobile: 'altMobile',
  'whatsapp number': 'whatsappNumber',
  whatsapp_number: 'whatsappNumber',
  whatsapp: 'whatsappNumber',
  email: 'email',
  'business category': 'category',
  category: 'category',
  'google business profile url': 'gbpUrl',
  gbp_url: 'gbpUrl',
  gbpurl: 'gbpUrl',
  'website url': 'websiteUrl',
  website_url: 'websiteUrl',
  website: 'websiteUrl',
  'business address': 'address',
  address: 'address',
  city: 'city',
  state: 'state',
  'pin code': 'pinCode',
  pincode: 'pinCode',
  pin_code: 'pinCode',
  'lead source': 'source',
  lead_source: 'source',
  source: 'source',
  remarks: 'remarks',
};

interface ParsedLeadRow {
  businessName: string;
  ownerName: string;
  mobile: string;
  altMobile?: string;
  whatsappNumber?: string;
  email?: string;
  category?: string;
  gbpUrl?: string;
  websiteUrl?: string;
  address?: string;
  city?: string;
  state?: string;
  pinCode?: string;
  source?: string;
  remarks?: string;
}

export function UploadLeadsPage({
  user,
  users,
  onNotify,
  onDone,
}: {
  user: User;
  users: User[];
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
  onDone: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<ParsedLeadRow[]>([]);
  const [duplicateMode, setDuplicateMode] = useState<'skip' | 'update'>('skip');
  const [assignedTo, setAssignedTo] = useState(user.id);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportHistory | null>(null);
  const [history, setHistory] = useState<ImportHistory[]>([]);

  async function loadHistory() {
    try {
      const res = await api<{ imports: ImportHistory[] }>('/api/imports');
      setHistory(res.imports);
    } catch {
      // silent
    }
  }

  useEffect(() => {
    void loadHistory();
  }, []);

  function downloadSampleTemplate() {
    exportRowsToCsv('cybernet_leads_sample_template.csv', [
      {
        'Business Name': 'Harmony Wellness Clinic',
        'Owner Name': 'Dr. Amit Deshpande',
        'Mobile Number': '9822110099',
        'Alternate Mobile Number': '9822110088',
        'WhatsApp Number': '9822110099',
        Email: 'info@harmonyclinic.example.com',
        'Business Category': 'Healthcare & Clinics',
        'Google Business Profile URL': 'https://maps.google.com/?q=Harmony+Clinic',
        'Website URL': '',
        'Business Address': 'FC Road, Shivajinagar',
        City: 'Pune',
        State: 'Maharashtra',
        'PIN Code': '411004',
        'Lead Source': 'CSV Import',
        Remarks: 'Interested in website and Google Maps profile optimization',
      },
      {
        'Business Name': 'Prime Kitchen Appliances',
        'Owner Name': 'Rakesh Bansal',
        'Mobile Number': '9811992200',
        'Alternate Mobile Number': '',
        'WhatsApp Number': '9811992200',
        Email: 'sales@primekitchen.example.com',
        'Business Category': 'Retail & Apparel',
        'Google Business Profile URL': '',
        'Website URL': 'https://primekitchen.example.com',
        'Business Address': 'Lajpat Nagar II',
        City: 'Delhi',
        State: 'Delhi',
        'PIN Code': '110024',
        'Lead Source': 'CSV Import',
        Remarks: 'Needs local SEO & WhatsApp catalog',
      },
    ]);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setResult(null);
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = new Uint8Array(ev.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
        const mapped: ParsedLeadRow[] = json.map((raw) => {
          const out: Record<string, string> = {};
          for (const [k, v] of Object.entries(raw)) {
            const normKey = FIELD_MAP[k.trim().toLowerCase()];
            if (normKey) out[normKey] = String(v ?? '').trim();
          }
          return out as unknown as ParsedLeadRow;
        });
        setRows(mapped);
        onNotify('info', `Parsed ${mapped.length} row(s) from ${file.name}. Review before importing.`);
      } catch {
        onNotify('error', 'Could not parse file. Upload a valid .csv, .xlsx, or .xls file.');
        setRows([]);
      }
    };
    reader.readAsArrayBuffer(file);
  }

  async function commitImport() {
    if (!rows.length) return;
    setImporting(true);
    try {
      const res = await api<{ history: ImportHistory }>('/api/leads/import', {
        method: 'POST',
        body: JSON.stringify({ fileName, duplicateMode, assignedTo, rows }),
      });
      setResult(res.history);
      setRows([]);
      if (fileRef.current) fileRef.current.value = '';
      onNotify(
        'success',
        `Imported ${res.history.insertedCount} new lead(s), updated ${res.history.updatedCount}, skipped ${res.history.skippedCount}.`
      );
      await loadHistory();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Upload Leads (CSV / Excel)</h1>
          <p className="text-xs text-slate-500">Bulk import business leads with preview, validation, and duplicate detection.</p>
        </div>
        <button type="button" onClick={downloadSampleTemplate} className={btnSecondaryCls}>
          <Download className="h-3.5 w-3.5" /> Download Sample Template
        </button>
      </div>

      {/* Upload Box */}
      <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
        <div
          className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center cursor-pointer transition-colors hover:border-blue-400 hover:bg-blue-50/30"
          onClick={() => fileRef.current?.click()}
        >
          <Upload className="h-7 w-7 text-blue-700" />
          <p className="mt-3 text-sm font-medium text-slate-900">
            {fileName ? `Selected: ${fileName}` : 'Click to upload CSV or Excel (.xlsx / .xls) file'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Required columns: Business Name, Mobile Number. Owner Name, WhatsApp, Email, City, State, PIN, Category, GBP &amp; Website URLs are supported.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FormField label="Duplicate Mobile / Business Handling">
            <select value={duplicateMode} onChange={(e) => setDuplicateMode(e.target.value as 'skip' | 'update')} className={inputCls}>
              <option value="skip">Skip Duplicates (Keep existing)</option>
              <option value="update">Update Existing Records</option>
            </select>
          </FormField>
          {user.role === 'admin' && (
            <FormField label="Assign Imported Leads To">
              <select value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} className={inputCls}>
                {users.filter((u) => u.active).map((u) => (
                  <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                ))}
              </select>
            </FormField>
          )}
          <div className="flex items-end">
            <button
              type="button"
              disabled={!rows.length || importing}
              onClick={() => void commitImport()}
              className={`${btnPrimaryCls} w-full py-2.5`}
            >
              {importing ? 'Importing...' : `Import ${rows.length} Previewed Row(s)`}
            </button>
          </div>
        </div>
      </div>

      {/* Preview Table */}
      {rows.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Import Preview ({rows.length} rows)</h2>
            <button type="button" onClick={() => setRows([])} className="text-xs text-slate-500 hover:text-rose-700">
              Clear preview
            </button>
          </div>
          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="px-4 py-2.5 font-medium">#</th>
                  <th className="px-4 py-2.5 font-medium">Business Name</th>
                  <th className="px-4 py-2.5 font-medium">Owner</th>
                  <th className="px-4 py-2.5 font-medium">Mobile</th>
                  <th className="px-4 py-2.5 font-medium">Category</th>
                  <th className="px-4 py-2.5 font-medium">City</th>
                  <th className="px-4 py-2.5 font-medium">Validation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, i) => {
                  const validBiz = Boolean(r.businessName?.trim());
                  const validMob = String(r.mobile || '').replace(/\D+/g, '').length >= 10;
                  const ok = validBiz && validMob;
                  return (
                    <tr key={i} className={ok ? '' : 'bg-rose-50/60'}>
                      <td className="px-4 py-2 font-mono text-slate-400">{i + 2}</td>
                      <td className="px-4 py-2 font-medium text-slate-900">{r.businessName || '—'}</td>
                      <td className="px-4 py-2 text-slate-700">{r.ownerName || '—'}</td>
                      <td className="px-4 py-2 font-mono text-slate-700">{r.mobile || '—'}</td>
                      <td className="px-4 py-2 text-slate-600">{r.category || 'General'}</td>
                      <td className="px-4 py-2 text-slate-600">{r.city || '—'}</td>
                      <td className="px-4 py-2">
                        {ok ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-700 font-medium">
                            <AlertCircle className="h-3.5 w-3.5" /> {!validBiz ? 'Missing name' : 'Invalid mobile'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Import Result Summary */}
      {result && (
        <div className="rounded-lg border border-emerald-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-emerald-900">Import Completed · {result.fileName}</h2>
              <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                Total: {result.totalRows} · Inserted: <strong className="text-emerald-700">{result.insertedCount}</strong> · Updated: <strong className="text-blue-700">{result.updatedCount}</strong> · Skipped: <strong>{result.skippedCount}</strong> · Failed: <strong className="text-rose-700">{result.failedCount}</strong>
              </p>
            </div>
            <button type="button" onClick={onDone} className={btnSecondaryCls}>
              View All Leads
            </button>
          </div>
          {result.errors.length > 0 && (
            <div className="overflow-x-auto border-t border-slate-100 pt-3">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-500">
                  <tr>
                    <th className="py-1.5 pr-4">Row</th>
                    <th className="py-1.5 pr-4">Business</th>
                    <th className="py-1.5 pr-4">Mobile</th>
                    <th className="py-1.5">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.errors.map((er, i) => (
                    <tr key={i}>
                      <td className="py-1.5 pr-4 font-mono">{er.rowNumber}</td>
                      <td className="py-1.5 pr-4">{er.businessName || '—'}</td>
                      <td className="py-1.5 pr-4 font-mono">{er.mobile || '—'}</td>
                      <td className="py-1.5 text-rose-700">{er.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* History */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5">
          <History className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-900">Import History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-medium">File</th>
                <th className="px-4 py-2.5 font-medium">Mode</th>
                <th className="px-4 py-2.5 text-right font-medium">Total</th>
                <th className="px-4 py-2.5 text-right font-medium">Inserted</th>
                <th className="px-4 py-2.5 text-right font-medium">Updated</th>
                <th className="px-4 py-2.5 text-right font-medium">Skipped</th>
                <th className="px-4 py-2.5 text-right font-medium">Failed</th>
                <th className="px-4 py-2.5 font-medium">Imported By</th>
                <th className="px-4 py-2.5 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.map((h) => (
                <tr key={h.id}>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{h.fileName}</td>
                  <td className="px-4 py-2.5 capitalize text-slate-600">{h.duplicateMode}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{h.totalRows}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700 font-medium">{h.insertedCount}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-blue-700">{h.updatedCount}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600">{h.skippedCount}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-rose-700">{h.failedCount}</td>
                  <td className="px-4 py-2.5 text-slate-700">{h.importedByName}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">{formatDateTime(h.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
