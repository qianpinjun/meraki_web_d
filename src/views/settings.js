// Settings, Two-Step Verification (MFA), Login History & Data Transparency

import { h, clear, icon } from '../utils/dom.js';
import { formatDateTime } from '../utils/math.js';
import { store, isDemo, setPref, signOutAll } from '../store/state.js';
import * as api from '../api/client.js';
import { toast } from './palette.js';

export function renderSettings() {
  let mfaState = { loading: !isDemo(), factor: null, remaining: null, enroll: null, newCodes: null };

  const root = h('div', {});

  async function loadMfaInfo() {
    if (isDemo()) return;
    try {
      const [factor, left] = await Promise.all([
        api.getAuthenticator().catch(() => null),
        api.callServerFn(api.SERVER_FNS.backupCodesLeft, undefined).catch(() => null),
      ]);
      mfaState = { ...mfaState, loading: false, factor, remaining: typeof left?.remaining === 'number' ? left.remaining : null };
    } catch {
      mfaState = { ...mfaState, loading: false };
    }
    render();
  }

  function render() {
    clear(root);

    root.appendChild(
      h('div', { class: 'page-head' }, [
        h('div', {}, [
          h('h1', { text: 'Settings & Security' }),
          h('p', { text: 'Appearance, privacy controls, two-step verification, sign-in trail, and data transparency.' }),
        ]),
      ])
    );

    const codeInput = h('input', { class: 'input mono', placeholder: '6-digit code', maxlength: '6', style: { maxWidth: '150px' } });

    root.appendChild(
      h('div', { class: 'grid-2' }, [
        // Appearance & Privacy
        h('div', { class: 'card' }, [
          h('div', { class: 'card-head' }, [
            h('div', { class: 'card-title' }, [icon('settings', 14), 'Appearance & Privacy']),
          ]),
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } }, [
            h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' } }, [
              h('div', {}, [
                h('strong', { text: 'Theme' }),
                h('div', { class: 'row-sub', text: 'Warm Ceramic (light) or Carbon & Signal (dark).' }),
              ]),
              h('div', { class: 'segmented' }, [
                h('button', {
                  class: `seg-btn${store.prefs.theme === 'light' ? ' active' : ''}`,
                  text: 'Light',
                  onClick: () => setPref('theme', 'light'),
                }),
                h('button', {
                  class: `seg-btn${store.prefs.theme === 'dark' ? ' active' : ''}`,
                  text: 'Dark',
                  onClick: () => setPref('theme', 'dark'),
                }),
              ]),
            ]),

            h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-subtle)' } }, [
              h('div', {}, [
                h('strong', { text: 'Accent Color' }),
                h('div', { class: 'row-sub', text: 'Switches the CSS token palette across the entire system.' }),
              ]),
              h('div', { class: 'swatch-row' }, [
                { id: 'vermilion', color: '#e04f2e', label: 'Vermilion' },
                { id: 'cobalt', color: '#2563eb', label: 'Cobalt' },
                { id: 'emerald', color: '#107c58', label: 'Emerald' },
                { id: 'amber', color: '#c96a0b', label: 'Amber' },
                { id: 'ink', color: '#1c1d21', label: 'Ink' },
              ].map((sw) =>
                h('button', {
                  type: 'button',
                  class: `swatch-dot${(store.prefs.accent || 'vermilion') === sw.id ? ' active' : ''}`,
                  style: { background: sw.color },
                  title: sw.label,
                  onClick: () => setPref('accent', sw.id),
                })
              )),
            ]),

            h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-subtle)' } }, [
              h('div', {}, [
                h('strong', { text: 'Privacy Blur Mode' }),
                h('div', { class: 'row-sub', text: 'Blurs grades, GPA, names, and notes until hovered — handy in class.' }),
              ]),
              h('button', {
                class: `btn btn-sm ${store.prefs.privacyBlur ? 'btn-primary' : ''}`,
                text: store.prefs.privacyBlur ? 'Blur On' : 'Blur Off',
                onClick: () => setPref('privacyBlur', !store.prefs.privacyBlur),
              }),
            ]),

            h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-subtle)' } }, [
              h('div', {}, [
                h('strong', { text: 'Invisible Login Preference' }),
                h('div', { class: 'row-sub', text: 'When enabled, skips inserting a login_events row on future sign-ins.' }),
              ]),
              h('button', {
                class: `btn btn-sm ${store.prefs.invisibleLogin ? 'btn-primary' : ''}`,
                text: store.prefs.invisibleLogin ? 'Enabled' : 'Disabled',
                onClick: () => setPref('invisibleLogin', !store.prefs.invisibleLogin),
              }),
            ]),
          ]),
        ]),

        // Two-Step Verification (MFA)
        h('div', { class: 'card' }, [
          h('div', { class: 'card-head' }, [
            h('div', { class: 'card-title' }, [icon('lock', 15), 'Two-Step Verification (TOTP)']),
            isDemo()
              ? h('span', { class: 'pill pill-violet', text: 'Demo Mode' })
              : h('span', { class: `pill ${mfaState.factor ? 'pill-green' : ''}`, text: mfaState.loading ? 'Checking…' : mfaState.factor ? 'Active' : 'Off' }),
          ]),

          isDemo()
            ? h('div', { class: 'callout info', text: 'Two-step verification manages live Supabase Auth TOTP factors and Meraki backup codes when signed in to a real account.' })
            : mfaState.enroll
              ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, [
                  h('div', { class: 'row-sub', text: 'Scan this QR code in your authenticator app or enter the secret manually, then confirm with a 6-digit code:' }),
                  mfaState.enroll.qrSvg
                    ? h('img', {
                        src: mfaState.enroll.qrSvg.startsWith('data:')
                          ? mfaState.enroll.qrSvg
                          : `data:image/svg+xml;utf8,${encodeURIComponent(mfaState.enroll.qrSvg)}`,
                        alt: 'Authenticator QR Code',
                        style: { width: '164px', height: '164px', background: '#fff', padding: '8px', borderRadius: '12px', border: '1px solid var(--border-subtle)' },
                      })
                    : null,
                  h('div', { class: 'mono', style: { padding: '8px 10px', borderRadius: '8px', background: 'var(--bg-subtle)', fontSize: '12px', wordBreak: 'break-all' }, text: `Secret: ${mfaState.enroll.secret}` }),
                  h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, [
                    codeInput,
                    h('button', {
                      class: 'btn btn-primary btn-sm',
                      text: 'Confirm & Enable',
                      onClick: async () => {
                        try {
                          await api.confirmMfaEnrollment(mfaState.enroll.id, codeInput.value);
                          mfaState.enroll = null;
                          toast('Two-step verification enabled!', { type: 'success' });
                          loadMfaInfo();
                        } catch (err) {
                          toast(err.message, { type: 'error' });
                        }
                      },
                    }),
                    h('button', { class: 'btn btn-sm', text: 'Cancel', onClick: () => { mfaState.enroll = null; render(); } }),
                  ]),
                ])
              : mfaState.factor
                ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, [
                    h('div', { class: 'row-sub', text: `Authenticator active since ${formatDateTime(mfaState.factor.createdAt)}.${mfaState.remaining != null ? ` Backup codes left: ${mfaState.remaining}/8.` : ''}` }),
                    mfaState.newCodes
                      ? h('div', { class: 'callout info' }, [
                          h('div', {}, [
                            h('strong', { text: 'Save these 8 single-use backup codes:' }),
                            h('div', { class: 'mono', style: { marginTop: '6px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 16px' } },
                              mfaState.newCodes.map((c) => h('span', { text: c }))
                            ),
                          ]),
                        ])
                      : null,
                    h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' } }, [
                      h('button', {
                        class: 'btn btn-sm',
                        text: 'Generate New Backup Codes',
                        onClick: async () => {
                          try {
                            const res = await api.callServerFn(api.SERVER_FNS.newBackupCodes, undefined);
                            mfaState.newCodes = Array.isArray(res?.codes) ? res.codes : [];
                            mfaState.remaining = mfaState.newCodes.length;
                            render();
                          } catch (err) {
                            toast(err.message, { type: 'error' });
                          }
                        },
                      }),
                      codeInput,
                      h('button', {
                        class: 'btn btn-danger btn-sm',
                        text: 'Disable MFA',
                        onClick: async () => {
                          if (!codeInput.value.trim()) {
                            toast('Enter a current 6-digit code to disable MFA', { type: 'warn' });
                            return;
                          }
                          try {
                            await api.disableMfaAuthenticator(mfaState.factor.id, codeInput.value);
                            mfaState.factor = null;
                            mfaState.newCodes = null;
                            toast('Two-step verification disabled', { type: 'info' });
                            render();
                          } catch (err) {
                            toast(err.message, { type: 'error' });
                          }
                        },
                      }),
                    ]),
                  ])
                : h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, [
                    h('div', { class: 'row-sub', text: 'Protect your Meraki account with a TOTP authenticator app.' }),
                    h('div', {}, [
                      h('button', {
                        class: 'btn btn-primary btn-sm',
                        text: 'Set up Authenticator',
                        onClick: async () => {
                          try {
                            mfaState.enroll = await api.startMfaEnrollment();
                            render();
                          } catch (err) {
                            toast(err.message, { type: 'error' });
                          }
                        },
                      }),
                    ]),
                  ]),
        ]),

        // Login History
        h('div', { class: 'card' }, [
          h('div', { class: 'card-head' }, [
            h('div', { class: 'card-title' }, [icon('clock', 15), `Sign-In History (${store.login_events.length})`]),
          ]),
          store.login_events.length === 0
            ? h('div', { class: 'row-sub', text: 'No login events recorded.' })
            : h('div', { class: 'list-stack', style: { maxHeight: '260px', overflowY: 'auto' } }, store.login_events.slice(0, 15).map((ev) =>
                h('div', { class: 'list-row' }, [
                  h('span', { class: 'mono', style: { fontSize: '12.5px' }, text: formatDateTime(ev.signed_in_at) }),
                  h('span', { class: 'pill', text: 'Password login' }),
                ])
              )),
        ]),

        // Data & Privacy Transparency + Global Sign-Out
        h('div', { class: 'card' }, [
          h('div', { class: 'card-head' }, [
            h('div', { class: 'card-title' }, [icon('shield', 15), 'Data & Privacy Transparency']),
          ]),
          h('ul', { style: { margin: '0 0 16px', paddingLeft: '18px', fontSize: '13px', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '6px' } }, [
            h('li', { text: 'Zero backend server: static HTML/CSS/JS running directly in your browser.' }),
            h('li', { text: 'Direct HTTPS only to Meraki’s Supabase project & server functions when in Live Mode; zero traffic in Demo Mode.' }),
            h('li', { text: 'Personal reminders, What-If simulations, theme, and auto-saved drafts stay strictly in browser localStorage.' }),
            h('li', { text: 'Global Sign-Out revokes your refresh token server-side via POST /auth/v1/logout?scope=global and wipes your stored session.' }),
          ]),
          h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, [
            h('button', {
              class: 'btn btn-danger',
              onClick: async () => {
                await signOutAll();
                toast('Signed out globally and cleared local session', { type: 'info' });
              },
            }, [icon('logout', 14), isDemo() ? 'Exit Demo Mode' : 'Global Sign-Out']),
          ]),
        ]),
      ])
    );
  }

  render();
  loadMfaInfo();
  return root;
}
