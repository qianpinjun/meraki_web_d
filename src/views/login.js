// Architectural Split Login — Visual Studio Specimen + Crisp Sign-In + Accent Switcher

import { h, icon } from '../utils/dom.js';
import { store, setPref, enterDemoMode, loginLive, verifyMfaLive } from '../store/state.js';
import { toast } from './palette.js';

const ACCENT_SWATCHES = [
  { id: 'vermilion', color: '#e04f2e', label: 'Vermilion' },
  { id: 'cobalt', color: '#2563eb', label: 'Cobalt' },
  { id: 'emerald', color: '#107c58', label: 'Emerald' },
  { id: 'amber', color: '#c96a0b', label: 'Amber' },
  { id: 'ink', color: '#1c1d21', label: 'Ink' },
];

export function renderLogin() {
  let pendingMfa = null;
  let busy = false;
  let errorMsg = '';

  const root = h('div', { class: 'login-shell' });

  function render() {
    root.innerHTML = '';

    const today = new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

    // Left: Architectural dot-grid visual specimen (Zero cheesy marketing buzzwords)
    const specimenBars = [
      { name: 'AP Calculus BC', score: '92.9%', pct: 93, color: '#2563eb' },
      { name: 'AP Computer Science A', score: '100%', pct: 100, color: '#12805c' },
      { name: 'World Literature', score: '92.0%', pct: 92, color: '#6148c7' },
      { name: 'AP Physics 1', score: '88.8%', pct: 89, color: '#0b7a94' },
    ];

    const visualPane = h('section', { class: 'login-visual-pane' }, [
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [
        h('div', { class: 'brand-lockup' }, [
          h('div', { class: 'brand-mark', text: 'M' }),
          h('div', { class: 'brand-text' }, [
            h('span', { class: 'brand-name', text: 'Meraki' }),
            h('span', { class: 'brand-sub', text: 'client' }),
          ]),
        ]),
        h('span', { class: 'mono', style: { fontSize: '11.5px', color: 'var(--text-muted)' }, text: today }),
      ]),

      h('div', { class: 'specimen-stack' }, [
        h('h1', { class: 'specimen-headline' }, [
          'Courses, grades & work — ',
          h('span', { text: 'in one place.' }),
        ]),
        h('div', { class: 'specimen-card' }, [
          h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [
            h('span', { class: 'mono', style: { fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }, text: 'Live Standing Preview' }),
            h('span', { class: 'pill pill-accent mono', text: '3.78 GPA' }),
          ]),
          ...specimenBars.map((b) =>
            h('div', { class: 'specimen-row' }, [
              h('span', { style: { display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, minWidth: '155px' } }, [
                h('span', { class: 'dot', style: { background: b.color } }),
                b.name,
              ]),
              h('div', { class: 'specimen-meter' }, [
                h('i', { style: { width: `${b.pct}%`, background: b.color } }),
              ]),
              h('span', { class: 'mono', style: { fontWeight: 600, minWidth: '42px', textAlign: 'right' }, text: b.score }),
            ])
          ),
        ]),
        h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap' } }, [
          h('span', { class: 'pill', text: 'What-If Simulator' }),
          h('span', { class: 'pill', text: 'Rubrics & Inline Marks' }),
          h('span', { class: 'pill', text: 'Timed Quiz Runner' }),
          h('span', { class: 'pill', text: '⌘K Palette' }),
        ]),
      ]),

      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '11.5px', color: 'var(--text-muted)' } }, [
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' } }, [
          h('span', { text: 'Just a copy of the real website: prioritize the use of meraki-education.app' }),
          h('div', { class: 'swatch-row', title: 'Accent color' }, ACCENT_SWATCHES.map((sw) =>
            h('button', {
              type: 'button',
              class: `swatch-dot${(store.prefs.accent || 'vermilion') === sw.id ? ' active' : ''}`,
              style: { background: sw.color },
              title: sw.label,
              onClick: () => setPref('accent', sw.id),
            })
          )),
        ]),
        h('span', { text: 'Thanks for the API, to: earth1283 · Zero relay server · Direct HTTPS to Supabase' }),
      ]),
    ]);

    // Right: Crisp Sign-In Card
    const emailInput = h('input', {
      id: 'login-email',
      class: 'input',
      type: 'text',
      placeholder: 'username',
      autocomplete: 'username',
      required: true,
    });
    const passInput = h('input', {
      id: 'login-pass',
      class: 'input',
      type: 'password',
      placeholder: '••••••••••••',
      autocomplete: 'current-password',
      required: true,
    });
    const invisibleCheck = h('input', { type: 'checkbox', checked: !!store.prefs.invisibleLogin });
    const mfaInput = h('input', {
      id: 'login-mfa',
      class: 'input mono',
      type: 'text',
      inputmode: 'numeric',
      maxlength: '6',
      placeholder: '000000',
      style: { fontSize: '20px', letterSpacing: '0.26em', textAlign: 'center' },
      autocomplete: 'one-time-code',
      required: true,
    });

    const cardBody = pendingMfa
      ? [
          h('span', { class: 'pill pill-accent', style: { marginBottom: '10px' }, text: 'Two-step verification' }),
          h('h2', { text: 'Enter code' }),
          h('p', { class: 'subtitle', text: `6-digit authenticator code for ${pendingMfa.email}.` }),
          errorMsg ? h('div', { class: 'callout warn', style: { marginBottom: '14px' }, text: errorMsg }) : null,
          h('form', {
            onSubmit: async (e) => {
              e.preventDefault();
              if (busy) return;
              busy = true;
              errorMsg = '';
              render();
              try {
                await verifyMfaLive(pendingMfa, mfaInput.value);
              } catch (err) {
                errorMsg = err.message || 'Verification failed';
                busy = false;
                render();
              }
            },
          }, [
            h('div', { class: 'field' }, [h('label', { for: 'login-mfa', text: 'TOTP Code' }), mfaInput]),
            h('button', { class: 'btn btn-primary btn-block', type: 'submit', disabled: busy, text: busy ? 'Verifying…' : 'Verify & Continue' }),
            h('button', {
              class: 'btn btn-ghost btn-block',
              type: 'button',
              style: { marginTop: '6px' },
              text: 'Back',
              onClick: () => {
                pendingMfa = null;
                errorMsg = '';
                render();
              },
            }),
          ]),
        ]
      : [
          h('h2', { text: 'Sign in' }),
          h('p', { class: 'subtitle', text: 'Use your Meraki credentials, or open the offline preview.' }),
          errorMsg ? h('div', { class: 'callout warn', style: { marginBottom: '14px' }, text: errorMsg }) : null,
          h('form', {
            onSubmit: async (e) => {
              e.preventDefault();
              if (busy) return;
              const idVal = emailInput.value.trim();
              const pwVal = passInput.value;
              if (!idVal || !pwVal) return;
              busy = true;
              errorMsg = '';
              setPref('invisibleLogin', invisibleCheck.checked);
              render();
              try {
                const res = await loginLive(idVal, pwVal, invisibleCheck.checked);
                if (res?.mfaRequired) {
                  pendingMfa = res.pending;
                  busy = false;
                  render();
                }
              } catch (err) {
                errorMsg = err.message || 'Sign-in failed';
                busy = false;
                render();
              }
            },
          }, [
            h('div', { class: 'field' }, [h('label', { for: 'login-email', text: 'Username or email' }), emailInput]),
            h('div', { class: 'field' }, [h('label', { for: 'login-pass', text: 'Password' }), passInput]),
            h('div', { style: { marginBottom: '16px' } }, [
              h('label', { class: 'checkbox-row' }, [
                invisibleCheck,
                h('span', { text: 'Invisible login (skip login_events)' }),
              ]),
            ]),
            h('button', { class: 'btn btn-primary btn-block', type: 'submit', disabled: busy, text: busy ? 'Signing in…' : 'Sign in' }),
          ]),
          h('div', { style: { marginTop: '14px', paddingTop: '14px', borderTop: '1px solid var(--border-subtle)' } }, [
            h('button', {
              class: 'btn btn-block',
              type: 'button',
              text: 'Open Offline Preview (Joshua W.)',
              onClick: () => {
                enterDemoMode();
                toast('Offline preview active — zero network traffic', { type: 'info' });
              },
            }),
          ]),
        ];

    const formPane = h('section', { class: 'login-form-pane' }, [
      h('div', { class: 'login-topbar-tools' }, [
        h('button', {
          class: 'btn btn-sm',
          onClick: () => setPref('theme', store.prefs.theme === 'dark' ? 'light' : 'dark'),
        }, [
          icon(store.prefs.theme === 'dark' ? 'sun' : 'moon', 14),
          h('span', { text: store.prefs.theme === 'dark' ? 'Light' : 'Dark' }),
        ]),
      ]),
      h('div', { class: 'login-card' }, cardBody),
    ]);

    root.appendChild(visualPane);
    root.appendChild(formPane);
    if (pendingMfa) requestAnimationFrame(() => mfaInput.focus());
  }

  render();
  return root;
}
