import { useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { checkImport, exportAll, importData, loadDemoData, useIsDemo, wipeAll } from '../data/repo';
import { todayISO } from '../data/dates';
import type { ValidationResult } from '../data/importExport';
import { ConfirmButton, PageHeader, Segmented } from '../components/ui';

export function Settings() {
  const { t, lang, setLang } = useI18n();
  const isDemo = useIsDemo();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<ValidationResult | null>(null);
  const [message, setMessage] = useState('');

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

  const doImport = async (mode: 'replace' | 'merge') => {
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
