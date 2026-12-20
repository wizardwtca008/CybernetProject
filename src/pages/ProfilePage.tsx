import React, { useState } from 'react';
import { Save, KeyRound } from 'lucide-react';
import { api } from '../api';
import type { User } from '../types';
import { btnPrimaryCls, FormField, inputCls } from '../components/UI';

export function ProfilePage({
  user,
  onUserUpdated,
  onNotify,
}: {
  user: User;
  onUserUpdated: (u: User) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [name, setName] = useState(user.name);
  const [mobile, setMobile] = useState(user.mobile);
  const [designation, setDesignation] = useState(user.designation);
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPw, setChangingPw] = useState(false);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api<{ user: User }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name, mobile, designation }),
      });
      onUserUpdated(res.user);
      onNotify('success', 'Profile updated successfully.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      onNotify('error', 'New password and confirmation do not match.');
      return;
    }
    setChangingPw(true);
    try {
      await api('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onNotify('success', 'Password changed successfully.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Password change failed.');
    } finally {
      setChangingPw(false);
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">My Profile</h1>
        <p className="text-xs text-slate-500">{user.email} · Role: <span className="capitalize font-medium text-slate-700">{user.role}</span></p>
      </div>

      <form onSubmit={saveProfile} className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Account Details</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Full Name" required>
            <input required value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </FormField>
          <FormField label="Mobile Number" required>
            <input required value={mobile} onChange={(e) => setMobile(e.target.value)} className={`${inputCls} font-mono`} />
          </FormField>
          <FormField label="Designation">
            <input value={designation} onChange={(e) => setDesignation(e.target.value)} className={inputCls} />
          </FormField>
          <FormField label="Email">
            <input disabled value={user.email} className={`${inputCls} bg-slate-50 text-slate-500`} />
          </FormField>
        </div>
        <button type="submit" disabled={saving} className={btnPrimaryCls}>
          <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>

      <form onSubmit={changePassword} className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Change Password</h2>
        <FormField label="Current Password" required>
          <input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className={inputCls} />
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="New Password" required>
            <input type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={inputCls} />
          </FormField>
          <FormField label="Confirm New Password" required>
            <input type="password" required minLength={6} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputCls} />
          </FormField>
        </div>
        <button type="submit" disabled={changingPw} className={btnPrimaryCls}>
          <KeyRound className="h-3.5 w-3.5" /> {changingPw ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </div>
  );
}
