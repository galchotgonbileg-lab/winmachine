import { useEffect, useState } from 'react';
import {
  GetConfig,
  SaveConfig,
  SelectDirectory,
  PurgeSourceDirBackups,
} from '../../wailsjs/go/main/App';

interface RetentionPolicy {
  hourlyForHours: number;
  dailyForDays: number;
  weeklyForWeeks: number;
  monthlyForMonths: number;
}

interface Config {
  sourceDirs: string[];
  targetDir: string;
  targetType: string;
  smbTarget: {
    server: string;
    share: string;
    username: string;
    password: string;
    domain: string;
    drive: string;
  };
  scheduleInterval: string;
  retention: RetentionPolicy;
  autoStart: boolean;
  excludePatterns: string[];
  stackBehindOffset: number;
}

const scheduleOptions = [
  { label: 'Every 15 minutes', value: '@every 15m' },
  { label: 'Every 30 minutes', value: '@every 30m' },
  { label: 'Every hour', value: '@every 1h' },
  { label: 'Every 2 hours', value: '@every 2h' },
  { label: 'Every 6 hours', value: '@every 6h' },
  { label: 'Every 12 hours', value: '@every 12h' },
  { label: 'Daily', value: '@every 24h' },
];

export default function Settings() {
  const [cfg, setCfg] = useState<Config | null>(null);
  const [saved, setSaved] = useState(false);
  const [excludeInput, setExcludeInput] = useState('');

  useEffect(() => {
    GetConfig().then((c: any) => {
      // Ensure smbTarget exists with defaults
      if (!c.smbTarget) {
        c.smbTarget = { server: '', share: '', username: '', password: '', domain: '', drive: 'Z:' };
      }
      if (!c.targetType) {
        c.targetType = 'local';
      }
      setCfg(c);
    });
  }, []);

  if (!cfg) return <div>Loading...</div>;

  const save = (updated: Config) => {
    setCfg(updated);
    SaveConfig(
      updated.sourceDirs,
      updated.targetDir,
      updated.targetType,
      updated.scheduleInterval,
      updated.smbTarget,
      updated.retention,
      updated.autoStart,
      updated.excludePatterns,
    ).then(() => {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    });
  };

  const addSourceDir = () => {
    SelectDirectory().then((dir) => {
      if (dir && !cfg.sourceDirs.includes(dir)) {
        save({ ...cfg, sourceDirs: [...cfg.sourceDirs, dir] });
      }
    });
  };

  const removeSourceDir = (dir: string) => {
    const deleteBackups = window.confirm(
      `Remove "${dir}" from backup sources?\n\nDo you also want to delete all existing backups for this folder?`
    );
    save({ ...cfg, sourceDirs: cfg.sourceDirs.filter((d) => d !== dir) });
    if (deleteBackups) {
      PurgeSourceDirBackups(dir).catch((err: any) =>
        console.error('Failed to purge backups:', err)
      );
    }
  };

  const addExcludePattern = () => {
    const pattern = excludeInput.trim();
    if (pattern && !cfg.excludePatterns.includes(pattern)) {
      save({ ...cfg, excludePatterns: [...cfg.excludePatterns, pattern] });
      setExcludeInput('');
    }
  };

  const removeExcludePattern = (pattern: string) => {
    save({ ...cfg, excludePatterns: cfg.excludePatterns.filter((p) => p !== pattern) });
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 className="page-title">Settings</h1>
        {saved && <span className="badge success">Saved ✓</span>}
      </div>

      {/* Source Dirs */}
      <div className="card">
        <h3>Source Folders</h3>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
          Select the folders you want to back up.
        </p>
        <div className="tag-list">
          {cfg.sourceDirs.map((dir) => (
            <div className="tag" key={dir}>
              📁 {dir}
              <button className="tag-remove" onClick={() => removeSourceDir(dir)}>×</button>
            </div>
          ))}
        </div>
        <button className="secondary" style={{ marginTop: 12 }} onClick={addSourceDir}>
          + Add Folder
        </button>
      </div>

      {/* Schedule */}
      <div className="card">
        <h3>Backup Schedule</h3>
        <div className="field">
          <label>Interval</label>
          <select
            value={cfg.scheduleInterval}
            onChange={(e) => save({ ...cfg, scheduleInterval: e.target.value })}
          >
            {scheduleOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Retention */}
      <div className="card">
        <h3>Retention Policy</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div className="field">
            <label>Keep hourly for (hours)</label>
            <input
              type="number" min={1}
              value={cfg.retention.hourlyForHours}
              onChange={(e) => save({ ...cfg, retention: { ...cfg.retention, hourlyForHours: +e.target.value } })}
            />
          </div>
          <div className="field">
            <label>Keep daily for (days)</label>
            <input
              type="number" min={1}
              value={cfg.retention.dailyForDays}
              onChange={(e) => save({ ...cfg, retention: { ...cfg.retention, dailyForDays: +e.target.value } })}
            />
          </div>
          <div className="field">
            <label>Keep weekly for (weeks)</label>
            <input
              type="number" min={1}
              value={cfg.retention.weeklyForWeeks}
              onChange={(e) => save({ ...cfg, retention: { ...cfg.retention, weeklyForWeeks: +e.target.value } })}
            />
          </div>
          <div className="field">
            <label>Keep monthly for (months)</label>
            <input
              type="number" min={1}
              value={cfg.retention.monthlyForMonths}
              onChange={(e) => save({ ...cfg, retention: { ...cfg.retention, monthlyForMonths: +e.target.value } })}
            />
          </div>
        </div>
      </div>

      {/* Exclude Patterns */}
      <div className="card">
        <h3>Exclude Patterns</h3>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
          Glob patterns for files and folders to skip (e.g., *.tmp, node_modules).
        </p>
        <div className="tag-list">
          {cfg.excludePatterns.map((p) => (
            <div className="tag" key={p}>
              {p}
              <button className="tag-remove" onClick={() => removeExcludePattern(p)}>×</button>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <input
            value={excludeInput}
            onChange={(e) => setExcludeInput(e.target.value)}
            placeholder="e.g., *.log"
            onKeyDown={(e) => e.key === 'Enter' && addExcludePattern()}
          />
          <button className="secondary" onClick={addExcludePattern}>Add</button>
        </div>
      </div>

      {/* Appearance — hidden from UI, value stored in config.json
      <div className="card">
        <h3>Appearance</h3>
        <div className="form-row">
          <label>Time Browser — behind stack offset: <strong>{cfg.stackBehindOffset ?? 5}%</strong></label>
          <input
            type="range"
            min={1}
            max={20}
            value={cfg.stackBehindOffset ?? 5}
            onChange={(e) => save({ ...cfg, stackBehindOffset: Number(e.target.value) })}
            style={{ width: '100%', accentColor: 'var(--accent)' }}
          />
          <p style={{ fontSize: 11, color: 'var(--text-secondary)', margin: '4px 0 0' }}>
            Controls how much of the behind windows peek above the active window (1–20% of stage height per layer).
          </p>
        </div>
      </div>
      */}

      {/* Auto-start */}
      <div className="card">
        <h3>Startup</h3>
        <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12, background: 'rgba(255,180,0,0.1)', border: '1px solid rgba(255,180,0,0.3)', borderRadius: 6, padding: '8px 12px' }}>
          {/* TODO: Future feature — save the current exe path in the config file and on next startup, if it has changed, automatically update the Windows registry entry */}
          ⚠️ This is a portable application. If you move the .exe file to a different location, you must disable and re-enable this option to update the registered path in Windows.
        </p>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={cfg.autoStart}
            onChange={(e) => save({ ...cfg, autoStart: e.target.checked })}
            style={{ width: 'auto', accentColor: 'var(--accent)' }}
          />
          Start нөөшлөх automatically when Windows starts
        </label>
      </div>
    </div>
  );
}
