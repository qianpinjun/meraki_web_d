// Split-Pane Threaded Messages Inbox — Contacts RPC, Auto Mark-Read, Composer & Teacher Notify

import { h, icon } from '../utils/dom.js';
import { formatDateTime, formatShortDate, initials } from '../utils/math.js';
import { store, personName, sendMessage, markMessagesRead, emit } from '../store/state.js';
import { openModal, toast } from './palette.js';

export function renderMessages() {
  const uid = store.session?.user_id;

  const threadMap = new Map();
  for (const m of store.messages) {
    const otherId = m.sender_id === uid ? m.recipient_id : m.sender_id;
    if (!threadMap.has(otherId)) threadMap.set(otherId, []);
    threadMap.get(otherId).push(m);
  }

  const threads = [...threadMap.entries()]
    .map(([otherId, msgs]) => {
      const sorted = [...msgs].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      const latest = sorted[sorted.length - 1];
      const unreadIds = sorted.filter((m) => m.recipient_id === uid && !m.read).map((m) => m.id);
      return { otherId, name: personName(otherId), messages: sorted, latest, unreadIds };
    })
    .sort((a, b) => new Date(b.latest.created_at) - new Date(a.latest.created_at));

  if (!store.selectedThreadId && threads.length > 0) {
    store.selectedThreadId = threads[0].otherId;
  }
  const activeThread = threads.find((t) => t.otherId === store.selectedThreadId) || threads[0] || null;

  if (activeThread && activeThread.unreadIds.length > 0) {
    setTimeout(() => markMessagesRead(activeThread.unreadIds), 120);
  }

  const contacts = store.message_contacts.length
    ? store.message_contacts
    : store.classes.map((c) => ({ id: c.teacher_id, full_name: c.teacher_name, label: c.name }));

  function openNewMessageModal(preselectId = '') {
    const recipientSel = h('select', { class: 'select' }, [
      ...contacts.map((c) => h('option', { value: c.id, selected: c.id === preselectId, text: `${c.full_name} — ${c.label}` })),
      uid ? h('option', { value: uid, text: 'Yourself (saved note)' }) : null,
    ]);
    const subjIn = h('input', { class: 'input', placeholder: 'Subject', required: true });
    const bodyIn = h('textarea', { class: 'textarea', placeholder: 'Write your message…', required: true });
    const notifyChk = h('input', { type: 'checkbox', checked: true });

    openModal({
      title: 'New Message',
      subtitle: 'Sends directly via PostgREST messages + optional teacher push notification.',
      content: (close) =>
        h('form', {
          onSubmit: async (e) => {
            e.preventDefault();
            if (!recipientSel.value || !bodyIn.value.trim()) return;
            try {
              const { notified } = await sendMessage({
                recipientId: recipientSel.value,
                subject: subjIn.value.trim() || '(No subject)',
                body: bodyIn.value.trim(),
                notify: notifyChk.checked,
              });
              store.selectedThreadId = recipientSel.value;
              close();
              toast(notified ? 'Message sent & recipient notified' : 'Message sent', { type: 'success' });
            } catch (err) {
              toast(err.message || 'Could not send message', { type: 'error' });
            }
          },
        }, [
          h('div', { class: 'field' }, [h('label', { text: 'To' }), recipientSel]),
          h('div', { class: 'field' }, [h('label', { text: 'Subject' }), subjIn]),
          h('div', { class: 'field' }, [h('label', { text: 'Message' }), bodyIn]),
          h('div', { style: { marginBottom: '14px' } }, [
            h('label', { class: 'checkbox-row' }, [notifyChk, h('span', { text: 'Notify teacher / recipient via app server' })]),
          ]),
          h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: '8px' } }, [
            h('button', { type: 'button', class: 'btn', text: 'Cancel', onClick: close }),
            h('button', { type: 'submit', class: 'btn btn-primary' }, [icon('send', 14), 'Send']),
          ]),
        ]),
    });
  }

  const replyInput = h('textarea', {
    class: 'textarea',
    style: { minHeight: '64px' },
    placeholder: activeThread ? `Reply to ${activeThread.name}…` : '',
  });
  const replyNotify = h('input', { type: 'checkbox', checked: true });

  return h('div', {}, [
    h('div', { class: 'page-head' }, [
      h('div', {}, [
        h('h1', { text: 'Messages' }),
        h('p', { text: `${threads.length} conversation${threads.length === 1 ? '' : 's'} grouped by person` }),
      ]),
      h('div', { class: 'page-actions' }, [
        h('button', { class: 'btn btn-primary', onClick: () => openNewMessageModal() }, [icon('plus', 15), 'New Message']),
      ]),
    ]),

    threads.length === 0
      ? h('div', { class: 'card empty-state' }, [
          h('strong', { text: 'Your inbox is empty' }),
          'Start a conversation with a teacher or school administrator.',
        ])
      : h('div', { class: 'inbox-shell' }, [
          h('div', { class: 'thread-list' }, threads.map((t) =>
            h('button', {
              class: `thread-item${activeThread?.otherId === t.otherId ? ' active' : ''}`,
              onClick: () => {
                store.selectedThreadId = t.otherId;
                emit();
              },
            }, [
              h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' } }, [
                h('strong', { class: 'sensitive', style: { fontSize: '13.5px' }, text: t.name }),
                h('span', { style: { fontSize: '11px', color: 'var(--text-muted)' }, text: formatShortDate(t.latest.created_at) }),
              ]),
              h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } }, [
                h('span', {
                  style: {
                    fontSize: '12.5px',
                    color: 'var(--text-secondary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  },
                  text: t.latest.subject || t.latest.body,
                }),
                t.unreadIds.length
                  ? h('span', { class: 'pill pill-accent', text: String(t.unreadIds.length) })
                  : null,
              ]),
            ])
          )),

          activeThread
            ? h('div', { class: 'chat-pane' }, [
                h('div', { class: 'chat-header' }, [
                  h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } }, [
                    h('div', { class: 'avatar', text: initials(activeThread.name) }),
                    h('div', {}, [
                      h('div', { class: 'sensitive', style: { fontWeight: 650, fontSize: '14.5px' }, text: activeThread.name }),
                      h('div', { class: 'row-sub', text: `${activeThread.messages.length} message${activeThread.messages.length === 1 ? '' : 's'}` }),
                    ]),
                  ]),
                ]),
                h('div', { class: 'chat-messages' }, activeThread.messages.map((m) => {
                  const isMe = m.sender_id === uid;
                  return h('div', { class: `bubble ${isMe ? 'me' : 'them'}` }, [
                    m.subject ? h('div', { style: { fontWeight: 650, fontSize: '12.5px', marginBottom: '4px', opacity: 0.9 }, text: m.subject }) : null,
                    h('div', { style: { whiteSpace: 'pre-wrap' }, text: m.body }),
                    h('div', { class: 'bubble-meta', text: `${formatDateTime(m.created_at)}${isMe && m.read ? ' · Read' : ''}` }),
                  ]);
                })),
                h('form', {
                  class: 'chat-composer',
                  onSubmit: async (e) => {
                    e.preventDefault();
                    const text = replyInput.value.trim();
                    if (!text) return;
                    const subj = activeThread.latest.subject?.startsWith('Re:')
                      ? activeThread.latest.subject
                      : `Re: ${activeThread.latest.subject || 'Message'}`;
                    try {
                      await sendMessage({
                        recipientId: activeThread.otherId,
                        subject: subj,
                        body: text,
                        notify: replyNotify.checked,
                      });
                      replyInput.value = '';
                      toast('Reply sent', { type: 'success' });
                    } catch (err) {
                      toast(err.message || 'Reply failed', { type: 'error' });
                    }
                  },
                }, [
                  replyInput,
                  h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [
                    h('label', { class: 'checkbox-row' }, [replyNotify, h('span', { text: 'Notify recipient' })]),
                    h('button', { type: 'submit', class: 'btn btn-primary btn-sm' }, [icon('send', 13), 'Send Reply']),
                  ]),
                ]),
              ])
            : h('div', { class: 'empty-state', text: 'Select a conversation.' }),
        ]),
  ]);
}
