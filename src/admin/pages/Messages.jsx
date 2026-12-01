import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { useToast } from '../../context/ToastContext';
import { useTitle } from '../../utils/hooks';
import { deleteMessage, errorMessage, getMessages, setMessageStatus } from '../api';
import { formatDateTime, LoadFailed, Loading, PageHead, Status } from '../ui';
import { useLoad } from '../useLoad';

const VIEWS = [
  { key: 'inbox', label: 'Inbox', status: undefined },
  { key: 'archived', label: 'Archived', status: 'archived' },
];

export default function Messages() {
  useTitle('Messages');
  const [view, setView] = useState(VIEWS[0]);
  const { data, error, reload, setData } = useLoad(() => getMessages(view.status), [view.key]);
  const { notify } = useToast();
  const { refreshCounts } = useOutletContext();
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState('');

  const act = async (message, action) => {
    if (action === 'delete' && !window.confirm(`Delete the message from ${message.name}? This can’t be undone.`)) return;
    setBusyId(message.id);
    setActionError('');
    try {
      if (action === 'delete') {
        await deleteMessage(message.id);
        setData((list) => list.filter((m) => m.id !== message.id));
        notify('Message deleted.');
      } else {
        const { data: updated } = await setMessageStatus(message.id, action);
        // Archiving or restoring moves the message to the other list.
        const leaves = (action === 'archived') !== (view.key === 'archived');
        setData((list) => (leaves ? list.filter((m) => m.id !== updated.id) : list.map((m) => (m.id === updated.id ? updated : m))));
        if (action === 'archived') notify('Message archived.');
        if (view.key === 'archived' && action !== 'archived') notify('Message moved to the inbox.');
      }
      refreshCounts();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageHead title="Messages" lead="Offers, questions and custom-piece requests sent from the Visit page." />

      <div className="ad-tabs" role="group" aria-label="Show messages">
        {VIEWS.map((v) => (
          <button key={v.key} type="button" aria-pressed={view.key === v.key} onClick={() => setView(v)}>
            {v.label}
          </button>
        ))}
      </div>

      {actionError && (
        <p className="field-error" role="alert">
          {actionError}
        </p>
      )}

      {error ? (
        <LoadFailed error={error} onRetry={reload} />
      ) : !data ? (
        <Loading />
      ) : data.length === 0 ? (
        <p className="ad-state">{view.key === 'archived' ? 'Nothing archived.' : 'No messages. New ones arrive here from the contact form.'}</p>
      ) : (
        <ul className="ad-messages">
          {data.map((m) => (
            <li key={m.id} className={`ad-message${m.status === 'new' ? ' is-new' : ''}`}>
              <header className="ad-message-head">
                <div>
                  <h2 className="ad-message-name">{m.name}</h2>
                  <p className="ad-hint">
                    <a href={`mailto:${m.email}`}>{m.email}</a>, <a href={`tel:${m.phone.replace(/[^\d+]/g, '')}`}>{m.phone}</a>
                  </p>
                </div>
                <div className="ad-row-end">
                  <span className="ad-hint">{formatDateTime(m.createdAt)}</span>
                  {m.status !== 'archived' && <Status status={m.status} />}
                </div>
              </header>
              <p className="ad-message-body">{m.message}</p>
              <div className="ad-message-actions">
                <a
                  className="ad-button ad-button--quiet"
                  href={`mailto:${m.email}?subject=${encodeURIComponent('Your message to Depot')}`}
                  onClick={() => m.status === 'new' && act(m, 'read')}
                >
                  Reply by email
                </a>
                {m.status === 'new' && (
                  <button type="button" className="plain-button ad-link" disabled={busyId === m.id} onClick={() => act(m, 'read')}>
                    Mark as read
                  </button>
                )}
                {m.status === 'read' && (
                  <button type="button" className="plain-button ad-link" disabled={busyId === m.id} onClick={() => act(m, 'new')}>
                    Mark as unread
                  </button>
                )}
                {m.status === 'archived' ? (
                  <button type="button" className="plain-button ad-link" disabled={busyId === m.id} onClick={() => act(m, 'read')}>
                    Move to inbox
                  </button>
                ) : (
                  <button type="button" className="plain-button ad-link" disabled={busyId === m.id} onClick={() => act(m, 'archived')}>
                    Archive
                  </button>
                )}
                <button type="button" className="plain-button ad-link ad-danger" disabled={busyId === m.id} onClick={() => act(m, 'delete')}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
