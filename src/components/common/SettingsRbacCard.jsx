import { useEffect, useState } from 'react';
import {
  fetchAdminUsersAndRoles,
  setUserRoleInCloud,
} from '../../services/cloudSyncService';
import { logError, logWarn } from '../../utils/logger';

export default function SettingsRbacCard({ user, isAdmin, showToast }) {
  const [cloudUsers, setCloudUsers] = useState([]);
  const [roleBusyUid, setRoleBusyUid] = useState(null);

  useEffect(() => {
    if (!user?.uid || !isAdmin) return undefined;
    let cancelled = false;
    fetchAdminUsersAndRoles()
      .then((list) => {
        if (!cancelled) setCloudUsers(list);
      })
      .catch((err) => logWarn('Failed to load RBAC users', err));
    return () => {
      cancelled = true;
    };
  }, [user?.uid, isAdmin]);

  if (!user || !isAdmin) return null;

  const handleToggleUserRole = async (targetUser) => {
    if (!user?.uid || !targetUser?.uid) return;
    if (targetUser.isPrimaryAdmin) {
      showToast?.('પ્રાથમિક Admin નો રોલ બદલી શકાતો નથી.');
      return;
    }
    const nextRole = targetUser.role === 'admin' ? 'user' : 'admin';
    setRoleBusyUid(targetUser.uid);
    try {
      await setUserRoleInCloud({
        targetUid: targetUser.uid,
        targetEmail: targetUser.email,
        targetDisplayName: targetUser.displayName,
        role: nextRole,
        adminUid: user.uid,
      });
      const updatedUsers = await fetchAdminUsersAndRoles({ forceRefresh: true });
      setCloudUsers(updatedUsers);
      showToast?.(
        nextRole === 'admin'
          ? `${targetUser.displayName || targetUser.email} ને Admin બનાવ્યા!`
          : `${targetUser.displayName || targetUser.email} ને Regular User કર્યા.`
      );
    } catch (err) {
      logError('Role update failed', err);
      showToast?.('રોલ અપડેટ કરવામાં ભૂલ આવી.');
    } finally {
      setRoleBusyUid(null);
    }
  };

  return (
    <div className="form-card settings-card-modern">
      <div className="settings-card-header">
        <div>
          <div
            className="form-section-title"
            style={{ marginBottom: 0, borderBottom: 'none', paddingBottom: 0 }}
          >
            યુઝર્સ અને રોલ મેનેજમેન્ટ (RBAC)
          </div>
          <p className="settings-card-sub">
            ફક્ત Admin જ આ સેટિંગ્સ પેજ જોઈ શકે છે. Regular Users ફક્ત એપ અને કોટેશન વાપરી શકે છે.
          </p>
        </div>
        <span className="role-badge admin">{cloudUsers.length} યુઝર્સ</span>
      </div>

      {cloudUsers.length === 0 ? (
        <p style={{ fontSize: '12.5px', color: 'var(--text2)', margin: 0 }}>
          કોઈ અન્ય લોગિન થયેલા યુઝર્સ મળ્યા નથી.
        </p>
      ) : (
        <div className="rbac-user-list">
          {cloudUsers.map((u) => (
            <div key={u.uid} className="rbac-user-row">
              <div className="rbac-user-main">
                {u.photoURL ? (
                  <img
                    src={u.photoURL}
                    alt=""
                    className="cloud-user-avatar"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="cloud-user-initial">
                    {String(u.displayName || u.email || 'U')
                      .trim()
                      .charAt(0)
                      .toUpperCase()}
                  </span>
                )}
                <div className="cloud-user-meta">
                  <strong>{u.displayName || 'Google યુઝર'}</strong>
                  <span>{u.email || u.uid}</span>
                </div>
              </div>
              <div className="rbac-user-actions">
                <span className={`role-badge ${u.role === 'admin' ? 'admin' : 'user'}`}>
                  {u.isPrimaryAdmin
                    ? 'Primary Admin'
                    : u.role === 'admin'
                    ? 'Admin'
                    : 'User'}
                </span>
                {!u.isPrimaryAdmin && (
                  <button
                    type="button"
                    className={`btn ${u.role === 'admin' ? 'btn-outline' : 'btn-primary'}`}
                    style={{ padding: '5px 10px', minHeight: '30px', fontSize: '11.5px' }}
                    disabled={roleBusyUid === u.uid}
                    onClick={() => handleToggleUserRole(u)}
                  >
                    {roleBusyUid === u.uid
                      ? '...'
                      : u.role === 'admin'
                      ? 'User કરો'
                      : 'Admin બનાવો'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
