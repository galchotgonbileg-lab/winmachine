import { useEffect, useState } from 'react';
import {
  GetAvailableDrives,
  GetConfig,
  SaveConfig,
  SelectTargetDirectory,
  TestSMBConnection,
} from '../../wailsjs/go/main/App';

interface SMBShareConfig {
  server: string;
  share: string;
  username: string;
  password: string;
  domain: string;
  drive: string;
}

interface Config {
  sourceDirs: string[];
  targetDir: string;
  targetType: string;
  smbTarget: SMBShareConfig;
  scheduleInterval: string;
  retention: {
    hourlyForHours: number;
    dailyForDays: number;
    weeklyForWeeks: number;
    monthlyForMonths: number;
  };
  autoStart: boolean;
  excludePatterns: string[];
  stackBehindOffset: number;
}

export default function Connection() {
  const [cfg, setCfg] = useState<Config | null>(null);
  const [saved, setSaved] = useState(false);
  const [availableDrives, setAvailableDrives] = useState<string[]>([]);
  const [showPassword, setShowPassword] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    GetConfig().then((c: any) => {
      if (!c.smbTarget) {
        c.smbTarget = { server: '', share: '', username: '', password: '', domain: '', drive: 'Z:' };
      }
      if (!c.targetType) c.targetType = 'local';
      setCfg(c);
    });
    GetAvailableDrives().then(setAvailableDrives);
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

  const updateSMB = (field: keyof SMBShareConfig, value: string) => {
    save({ ...cfg, smbTarget: { ...cfg.smbTarget, [field]: value } });
  };

  const selectTarget = () => {
    SelectTargetDirectory().then((dir) => {
      if (dir) save({ ...cfg, targetDir: dir });
    });
  };

  const testSMB = () => {
    setTesting(true);
    setTestResult(null);
    TestSMBConnection(cfg.smbTarget)
      .then(() => setTestResult({ ok: true, msg: 'Connection successful!' }))
      .catch((err: any) => setTestResult({ ok: false, msg: String(err) }))
      .finally(() => setTesting(false));
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 className="page-title">Холболт</h1>
        {saved && <span className="badge success">Saved ✓</span>}
      </div>

      <div className="card">
        <h3>Backup Target</h3>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
          Choose a local folder or an SMB network share.
        </p>
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <button
            className={cfg.targetType === 'local' ? 'primary' : 'secondary'}
            onClick={() => save({ ...cfg, targetType: 'local' })}
          >
            📁 Local Folder
          </button>
          <button
            className={cfg.targetType === 'smb' ? 'primary' : 'secondary'}
            onClick={() => save({ ...cfg, targetType: 'smb' })}
          >
            🌐 SMB Network Share
          </button>
        </div>

        {cfg.targetType === 'local' && (
          <div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>
              Must be on an NTFS volume for hard link support.
            </p>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                readOnly
                value={cfg.targetDir || 'Not set'}
                style={{ flex: 1, cursor: 'pointer', opacity: cfg.targetDir ? 1 : 0.5 }}
                onClick={selectTarget}
              />
              <button className="secondary" onClick={selectTarget}>Browse</button>
            </div>
          </div>
        )}

        {cfg.targetType === 'smb' && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="field">
                <label>Server (IP or hostname)</label>
                <input
                  value={cfg.smbTarget.server}
                  onChange={(e) => updateSMB('server', e.target.value)}
                  placeholder="192.168.1.100 or nas.local"
                />
              </div>
              <div className="field">
                <label>Share name</label>
                <input
                  value={cfg.smbTarget.share}
                  onChange={(e) => updateSMB('share', e.target.value)}
                  placeholder="Backups"
                />
              </div>
              <div className="field">
                <label>Domain (optional)</label>
                <input
                  value={cfg.smbTarget.domain}
                  onChange={(e) => updateSMB('domain', e.target.value)}
                  placeholder="WORKGROUP"
                />
              </div>
              <div className="field">
                <label>Mount as drive</label>
                <select
                  value={cfg.smbTarget.drive}
                  onChange={(e) => updateSMB('drive', e.target.value)}
                >
                  {cfg.smbTarget.drive && !availableDrives.includes(cfg.smbTarget.drive) && (
                    <option value={cfg.smbTarget.drive}>{cfg.smbTarget.drive} (current)</option>
                  )}
                  {availableDrives.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Username</label>
                <input
                  value={cfg.smbTarget.username}
                  onChange={(e) => updateSMB('username', e.target.value)}
                  placeholder="user"
                  autoComplete="off"
                />
              </div>
              <div className="field">
                <label>Password</label>
                <div style={{ display: 'flex', gap: 4 }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={cfg.smbTarget.password}
                    onChange={(e) => updateSMB('password', e.target.value)}
                    placeholder="••••••••"
                    autoComplete="off"
                    style={{ flex: 1 }}
                  />
                  <button
                    className="secondary"
                    style={{ padding: '6px 10px', fontSize: 12 }}
                    onClick={() => setShowPassword(!showPassword)}
                    title={showPassword ? 'Hide' : 'Show'}
                  >
                    {showPassword ? '🙈' : '👁'}
                  </button>
                </div>
              </div>
            </div>

            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 8 }}>
              UNC: <code style={{ color: 'var(--text-primary)' }}>\\{cfg.smbTarget.server || '...'}\{cfg.smbTarget.share || '...'}</code> → {cfg.smbTarget.drive || '?:'}
            </p>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 12 }}>
              <button
                className="primary"
                onClick={testSMB}
                disabled={testing || !cfg.smbTarget.server || !cfg.smbTarget.share}
              >
                {testing ? 'Testing...' : '🔌 Test Connection'}
              </button>
              {testResult && (
                <span className={`badge ${testResult.ok ? 'success' : 'danger'}`}>
                  {testResult.msg}
                </span>
              )}
            </div>

            <div className="field" style={{ marginTop: 16 }}>
              <label>Subdirectory on share (optional)</label>
              <input
                value={cfg.targetDir}
                onChange={(e) => save({ ...cfg, targetDir: e.target.value })}
                placeholder={`${cfg.smbTarget.drive}\\нөөшлөхBackups`}
              />
              <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
                Leave empty to use the root of the share. Path relative to the mounted drive.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
