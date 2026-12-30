import { brandStyles } from '../brandStyles.js';
import { html, css, LitElement } from '../../assets/lit-core-2.7.4.min.js';
import { unifiedPageStyles } from './sharedPageStyles.js';

const MAX_QUERY_CHARS = 5000;

export class FeedbackView extends LitElement {
    static properties = {
        _query: { state: true },
        _email: { state: true },
        _signedInEmail: { state: true },
        _os: { state: true },
        _appVersion: { state: true },
        _submitting: { state: true },
        _submitted: { state: true },
        _error: { state: true },
    };

    static styles = [
        unifiedPageStyles,
        brandStyles,
        css`
            .feedback-form {
                display: flex;
                flex-direction: column;
                gap: 18px;
            }
            textarea.control {
                width: 100%;
                min-height: 180px;
                resize: vertical;
                line-height: 1.6;
                padding: 12px 14px;
            }
            .meta-row {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 8px;
            }
            .meta-pill {
                display: inline-flex;
                align-items: center;
                padding: 4px 10px;
                border-radius: 999px;
                border: 1px solid var(--border);
                background: var(--bg-elevated);
                color: var(--text-muted);
                font-size: 12px;
                font-family: var(--font-mono);
            }
            .feedback-footer {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                flex-wrap: wrap;
            }
            .char-count {
                font-size: 12px;
                color: var(--text-muted);
                font-family: var(--font-mono);
            }
            .feedback-error {
                margin: 0;
                font-size: 13px;
                color: var(--danger);
            }
            .feedback-done {
                display: flex;
                flex-direction: column;
                align-items: flex-start;
                gap: 14px;
            }
            .feedback-done p {
                margin: 0;
                color: var(--text-secondary);
                font-size: 14px;
                line-height: 1.6;
            }
        `,
    ];

    constructor() {
        super();
        this._query = '';
        this._email = '';
        this._signedInEmail = '';
        this._os = '';
        this._appVersion = '';
        this._submitting = false;
        this._submitted = false;
        this._error = '';
    }

    connectedCallback() {
        super.connectedCallback();
        void this._loadMeta();
    }

    async _loadMeta() {
        const [meta, auth] = await Promise.all([
            cheatingDaddy.feedback?.meta().catch(() => null),
            cheatingDaddy.auth?.status().catch(() => null),
        ]);
        if (meta) {
            this._os = meta.os || '';
            this._appVersion = meta.appVersion || '';
        }
        this._signedInEmail = auth?.user?.email || '';
    }

    async _handleSubmit(event) {
        event.preventDefault();
        if (this._submitting) return;
        const query = this._query.trim();
        if (!query) {
            this._error = 'Enter your feedback before sending.';
            return;
        }
        this._submitting = true;
        this._error = '';
        try {
            await cheatingDaddy.feedback.submit({
                query,
                email: this._signedInEmail ? undefined : this._email.trim() || undefined,
            });
            this._query = '';
            this._submitted = true;
        } catch (error) {
            this._error = error.message || 'Could not send feedback. Please try again.';
        } finally {
            this._submitting = false;
        }
    }

    render() {
        const metaItems = [
            this._signedInEmail || '',
            this._appVersion ? `v${this._appVersion}` : '',
            this._os || '',
        ].filter(Boolean);

        return html`
            <div class="unified-page">
                <div class="unified-wrap">
                    <section class="surface">
                        <div class="surface-title">Feedback</div>
                        ${
                            this._submitted
                                ? html`
                                      <div class="feedback-done" role="status">
                                          <p>Thanks — your feedback has been sent.</p>
                                          <button
                                              type="button"
                                              @click=${() => {
                                                  this._submitted = false;
                                                  this._error = '';
                                              }}
                                          >
                                              Send another
                                          </button>
                                      </div>
                                  `
                                : html`
                                      <form class="feedback-form" @submit=${this._handleSubmit}>
                                          ${
                                              !this._signedInEmail
                                                  ? html`
                                                        <div class="form-group">
                                                            <label class="form-label" for="feedback-email">Email (optional)</label>
                                                            <input
                                                                id="feedback-email"
                                                                class="control"
                                                                type="email"
                                                                autocomplete="email"
                                                                placeholder="you@example.com"
                                                                .value=${this._email}
                                                                ?disabled=${this._submitting}
                                                                @input=${e => (this._email = e.target.value)}
                                                            />
                                                        </div>
                                                    `
                                                  : ''
                                          }
                                          <div class="form-group">
                                              <label class="form-label" for="feedback-query">Message</label>
                                              <textarea
                                                  id="feedback-query"
                                                  class="control"
                                                  maxlength=${MAX_QUERY_CHARS}
                                                  placeholder="Share a bug, question, or feature request…"
                                                  .value=${this._query}
                                                  ?disabled=${this._submitting}
                                                  @input=${e => {
                                                      this._query = e.target.value;
                                                      if (this._error) this._error = '';
                                                  }}
                                              ></textarea>
                                          </div>
                                          ${
                                              metaItems.length
                                                  ? html`
                                                        <div class="meta-row" aria-label="Included automatically">
                                                            ${metaItems.map(item => html`<span class="meta-pill">${item}</span>`)}
                                                        </div>
                                                    `
                                                  : ''
                                          }
                                          ${this._error ? html`<p class="feedback-error" role="alert">${this._error}</p>` : ''}
                                          <div class="feedback-footer">
                                              <span class="char-count">${this._query.length} / ${MAX_QUERY_CHARS}</span>
                                              <button
                                                  class="btn-primary"
                                                  type="submit"
                                                  ?disabled=${this._submitting || !this._query.trim()}
                                              >
                                                  ${this._submitting ? 'Sending…' : 'Send feedback'}
                                              </button>
                                          </div>
                                      </form>
                                  `
                        }
                    </section>
                </div>
            </div>
        `;
    }
}

customElements.define('feedback-view', FeedbackView);
