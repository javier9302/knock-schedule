import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { checkImport, exportAll, importData, loadDemoData, setMyName, useIsDemo, useMyName, wipeAll, type ImportMode } from '../data/repo';
import { todayISO } from '../data/dates';
import type { ValidationResult } from '../data/importExport';
import { ConfirmButton, Field, PageHeader, Segmented } from '../components/ui';

export function Settings() {
  const { t, lang, setLang } = useI18n();
  const isDemo = useIsDemo();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<ValidationResult | null>(null);
  const [message, setMessage] = useState('');
  const savedName = useMyName();
  const [name, setName] = useState('');
  useEffect(() => { if (savedName !== undefined) setName(savedName); }, [savedName]);

  const doExport = async () => {
    const data = await exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `knock-schedule-backup-${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage(t('exportDone'));
  };

  const onFile = async (file: File | undefined) => {
    setMessage('');
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text());
      setPending(checkImport(raw));
    } catch {
      setPending({ ok: false, errors: [t('importNotJson')] });
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const doImport = async (mode: ImportMode) => {
    if (!pending?.data) return;
    await importData(pending.data, mode);
    setPending(null);
    setMessage(t('importDone'));
  };

  return (
    <div>
      <PageHeader title={t('settings')} back="/more" />
      {message && <div className="notice success">{message}</div>}

      <section className="card settings-block">
        <h2>{t('language')}</h2>
        <Segmented value={lang} onChange={setLang} options={[{ value: 'en', label: 'English' }, { value: 'ja', label: '日本語' }]} />
      </section>

      <section className="card settings-block">
        <h2>{t('yourName')}</h2>
        <p className="muted small">{t('yourNameHint')}</p>
        <form className="row" onSubmit={async (e) => { e.preventDefault(); await setMyName(name); setMessage(t('saved')); }}>
          <Field label={t('name')}><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex" /></Field>
          <button className="btn btn-primary" type="submit">{t('save')}</button>
        </form>
      </section>

      <section className="card settings-block">
        <h2>{t('backup')}</h2>
        <p className="muted small">{t('backupHint')}</p>
        <button className="btn btn-primary btn-block" onClick={doExport}>⬇ {t('exportJson')}</button>
        <button className="btn btn-secondary btn-block" onClick={() => fileRef.current?.click()}>⬆ {t('importJson')}</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => onFile(e.target.files?.[0])} data-testid="import-file" />
        {pending && !pending.ok && (
          <div className="error">
            <strong>{t('importErrors')}</strong>
            <ul>{pending.errors.map((er, i) => <li key={i}>{er}</li>)}</ul>
            <button className="btn btn-secondary" onClick={() => setPending(null)}>{t('ok')}</button>
          </div>
        )}
        {pending?.ok && pending.data && (
          <div className="confirm-box">
            <p><strong>{t('importSummary')}</strong></p>
            <p>{t('importCounts', {
              students: pending.data.students.length, places: pending.data.places.length, slots: pending.data.weeklySchedule.length,
              logs: pending.data.lessonLogs.length, events: pending.data.runEvents.length,
            })}</p>
            <p>{t('importCounts2', { rides: pending.data.rides.length, sessions: pending.data.sessions.length, notes: pending.data.notes.length })}</p>
            <button className="btn btn-primary btn-block" onClick={() => doImport('schedule')}>{t('importSchedule')}</button>
            <p className="muted small">{t('importScheduleHint')}</p>
            <button className="btn btn-danger btn-block" onClick={() => doImport('replace')}>{t('importReplace')}</button>
            <button className="btn btn-secondary btn-block" onClick={() => doImport('merge')}>{t('importMerge')}</button>
            <button className="btn btn-secondary btn-block" onClick={() => setPending(null)}>{t('cancel')}</button>
          </div>
        )}
      </section>

      <section className="card settings-block">
        <h2>{t('demoData')}</h2>
        <p className="muted small">{isDemo ? t('demoLoadedHint') : t('demoHint')}</p>
        <ConfirmButton className="btn btn-secondary btn-block" label={t('loadDemo')} confirmLabel={t('loadDemoConfirm')}
          onConfirm={async () => { await loadDemoData(); setMessage(t('demoLoaded')); }} />
      </section>

      <section className="card settings-block">
        <h2>{t('dangerZone')}</h2>
        <p className="muted small">{t('deleteAllHint')}</p>
        <ConfirmButton className="btn btn-danger btn-block" label={t('deleteAll')} confirmLabel={t('deleteAllConfirm')}
          requireText="DELETE" onConfirm={async () => { await wipeAll(); setMessage(t('deleteAllDone')); }} />
      </section>

      <p className="muted small center">{t('privacyNote')}<br />v{__APP_VERSION__}</p>
    </div>
  );
}
