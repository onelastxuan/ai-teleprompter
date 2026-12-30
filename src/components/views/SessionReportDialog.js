import { html, css, LitElement } from '../../assets/lit-core-2.7.4.min.js';
import { brandStyles } from '../brandStyles.js';
import { DEFAULT_DASHBOARD_URL } from '../billingUtils.js';
import { renderMarkdown } from '../markdown.js';

// Full-window post-session Cloud report dialog.
// Shows an animated skeleton loader while the backend generates the report, then renders the Markdown report.

const POLL_INTERVAL_MS = 2000;
const AUTO_GENERATE_AFTER_POLLS = 3;
const MAX_POLLS = 24;

const PROFILE_LABELS = {
    interview: 'Job Interview',
    sales: 'Sales Call',
    meeting: 'Business Meeting',
    presentation: 'Presentation',
    negotiation: 'Negotiation',
    exam: 'Exam Assistant',
};

// Phosphor Icons (regular), MIT.
const CLOSE_PATH =
    'M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z';

const SECTION_ICONS = ['assets/svg/summary.svg', 'assets/svg/next-steps.svg', 'assets/svg/improvements.svg'];

function sectionIconUrl(title, index) {
    const lower = String(title || '').toLowerCase();
    if (lower.includes('summary')) return 'assets/svg/summary.svg';
    if (lower.includes('step')) return 'assets/svg/next-steps.svg';
    if (lower.includes('improv')) return 'assets/svg/improvements.svg';
    return SECTION_ICONS[index] || 'assets/svg/summary.svg';
}

function formatDuration(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) return '';
    const mins = Math.max(1, Math.round(seconds / 60));
    if (mins < 60) return `${mins} min`;
    const hours = Math.floor(mins / 60);
    const rem = mins % 60;
    return rem ? `${hours} hr ${rem} min` : `${hours} hr${hours === 1 ? '' : 's'}`;
}

export class SessionReportDialog extends LitElement {
    static properties = {
        onExternalLink: { type: Function },
        _status: { state: true }, // 'loading' | 'ready' | 'error'
        _markdown: { state: true },
        _error: { state: true },
        _profile: { state: true },
        _durationLabel: { state: true },
        _dashboardUrl: { state: true },
        _sections: { state: true },
    };

    static styles = [
        brandStyles,
        css`
            dialog {
                position: fixed;
                inset: 0;
                box-sizing: border-box;
                width: calc(100vw - 4px);
                height: calc(100vh - 4px);
                max-width: none;
                max-height: none;
                margin: 2px;
                padding: 0;
                border: 0;
                border-radius: 14px;
                color: var(--neutral-171717, #171717);
                background: var(--neutral-ffffff, #ffffff);
                box-shadow: none;
                overflow: hidden;
                font-family: var(--font);
            }
            dialog::backdrop {
                background: transparent;
            }
            .layout {
                display: grid;
                grid-template-columns: 240px 1fr;
                height: 100%;
            }
            .rail {
                display: flex;
                flex-direction: column;
                padding: 32px 24px;
                background: var(--neutral-fafafa, #fafafa);
                border-right: 1px solid var(--neutral-ececf0, #ececf0);
                -webkit-app-region: drag;
            }
            .rail h2 {
                margin: 0;
                font-size: 22px;
                font-weight: 500;
                letter-spacing: -0.02em;
            }
            .rail-meta {
                margin: 8px 0 28px;
                font-size: 13px;
                line-height: 1.5;
                color: var(--neutral-666666, #666666);
            }
            .rail-nav {
                display: grid;
                gap: 4px;
                margin: 0;
                padding: 0;
                list-style: none;
            }
            .rail-nav button {
                display: flex;
                align-items: center;
                gap: 12px;
                width: 100%;
                padding: 10px 12px;
                border: 0;
                border-radius: 10px;
                background: transparent;
                box-shadow: none;
                text-shadow: none;
                font-family: var(--font);
                font-size: 14px;
                font-weight: 500;
                color: var(--neutral-666666, #666666);
                text-align: left;
                cursor: pointer;
                -webkit-app-region: no-drag;
                transition: background-color 150ms ease;
            }
            .rail-nav button:hover:not(:disabled) {
                background: rgba(23, 23, 37, 0.05);
                color: inherit;
            }
            .rail-nav button:disabled {
                opacity: 0.45;
                cursor: default;
            }
            .rail-icon {
                width: 20px;
                height: 20px;
                flex-shrink: 0;
                background: #1648e5;
                -webkit-mask: var(--icon) center / contain no-repeat;
                mask: var(--icon) center / contain no-repeat;
            }
            .rail-nav button:disabled .rail-icon {
                background: currentColor;
            }
            .status-dot {
                width: 8px;
                height: 8px;
                border-radius: 50%;
                background: #1648e5;
                flex-shrink: 0;
            }
            .status-dot.pulsing {
                animation: dot-pulse 1.4s ease-in-out infinite;
            }
            @keyframes dot-pulse {
                0%,
                100% {
                    opacity: 0.35;
                }
                50% {
                    opacity: 1;
                }
            }
            .content {
                position: relative;
                display: flex;
                flex-direction: column;
                min-height: 0;
                overflow: hidden;
                -webkit-app-region: drag;
            }
            .content-scroll {
                flex: 1;
                min-height: 0;
                overflow: auto;
                padding: 32px 36px 24px;
            }
            .content-inner {
                width: 100%;
                max-width: 640px;
                margin: 0 auto;
                display: flex;
                flex-direction: column;
                gap: 20px;
            }
            .content-inner :is(button, a, .report-body),
            .actions-bar button {
                -webkit-app-region: no-drag;
            }
            .actions-bar {
                flex-shrink: 0;
                padding: 16px 36px 22px;
                border-top: 1px solid var(--neutral-ececf0, #ececf0);
                background: var(--neutral-ffffff, #ffffff);
            }
            button.brand-segment {
                font-family: var(--font);
                cursor: pointer;
            }
            .close {
                position: absolute;
                top: 16px;
                right: 16px;
                display: grid;
                place-items: center;
                width: 32px;
                height: 32px;
                padding: 0;
                border: 0;
                border-radius: 8px;
                background: none;
                box-shadow: none;
                color: inherit;
                -webkit-app-region: no-drag;
            }
            .close:hover {
                background: rgba(23, 23, 37, 0.06);
            }

            /* Skeleton loader */
            .skeleton-wrap {
                display: flex;
                flex-direction: column;
                gap: 28px;
                padding-top: 6px;
            }
            .skeleton-banner {
                display: inline-flex;
                align-items: center;
                gap: 10px;
                font-size: 13px;
                color: var(--neutral-666666, #666666);
            }
            .skeleton-section {
                display: flex;
                flex-direction: column;
                gap: 10px;
            }
            .skeleton-section + .skeleton-section {
                padding-top: 22px;
                border-top: 1px solid var(--neutral-ececf0, #ececf0);
            }
            .skel {
                border-radius: 8px;
                background: linear-gradient(
                    90deg,
                    rgba(23, 23, 37, 0.06) 25%,
                    rgba(23, 23, 37, 0.12) 50%,
                    rgba(23, 23, 37, 0.06) 75%
                );
                background-size: 200% 100%;
                animation: shimmer 1.5s ease-in-out infinite;
            }
            .skel-heading {
                height: 20px;
                width: 150px;
                margin-bottom: 4px;
            }
            .skel-line {
                height: 13px;
            }
            .skel-bullet {
                display: flex;
                align-items: center;
                gap: 10px;
            }
            .skel-bullet::before {
                content: '';
                width: 6px;
                height: 6px;
                border-radius: 50%;
                background: rgba(23, 23, 37, 0.14);
                flex-shrink: 0;
            }
            .skel-bullet .skel {
                flex: 1;
            }
            @keyframes shimmer {
                0% {
                    background-position: 200% 0;
                }
                100% {
                    background-position: -200% 0;
                }
            }

            /* Rendered Markdown report */
            .report-body {
                font-size: 14px;
                line-height: 1.7;
                color: var(--neutral-171717, #171717);
                user-select: text;
                cursor: text;
            }
            .report-body > :first-child {
                margin-top: 0;
            }
            .report-body h1,
            .report-body h2,
            .report-body h3 {
                font-weight: 600;
                letter-spacing: -0.02em;
                color: var(--neutral-171717, #171717);
            }
            .report-body h2 {
                font-size: 17px;
                margin: 26px 0 10px;
                padding-top: 20px;
                border-top: 1px solid var(--neutral-ececf0, #ececf0);
            }
            .report-body h2:first-child {
                margin-top: 0;
                padding-top: 0;
                border-top: 0;
            }
            .report-body h3 {
                font-size: 15px;
                margin: 18px 0 8px;
            }
            .report-body p {
                margin: 0 0 12px;
            }
            .report-body ul,
            .report-body ol {
                margin: 0 0 14px;
                padding-left: 20px;
            }
            .report-body li {
                margin: 0 0 8px;
            }
            .report-body strong {
                font-weight: 600;
            }
            .report-body code {
                font-family: var(--font-mono);
                font-size: 12.5px;
                padding: 2px 6px;
                border-radius: 6px;
                background: var(--neutral-f2f2f5, #f2f2f5);
            }
            .report-body pre {
                margin: 12px 0;
                padding: 12px 14px;
                border-radius: 10px;
                background: var(--neutral-f2f2f5, #f2f2f5);
                overflow-x: auto;
            }
            .report-body pre code {
                padding: 0;
                background: none;
            }
            .report-body a {
                color: #1648e5;
                text-decoration: underline;
                text-underline-offset: 2px;
                cursor: pointer;
            }

            /* Error state */
            .error-box {
                padding: 20px;
                border-radius: 14px;
                border: 1px solid rgba(180, 35, 24, 0.25);
                background: rgba(180, 35, 24, 0.06);
                display: flex;
                flex-direction: column;
                gap: 12px;
            }
            .error-title {
                margin: 0;
                font-size: 15px;
                font-weight: 600;
            }
            .error-msg {
                margin: 0;
                font-size: 13px;
                line-height: 1.5;
                color: var(--neutral-666666, #666666);
            }

            /* Footer actions */
            .actions {
                width: 100%;
                max-width: 640px;
                margin: 0 auto;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                flex-wrap: wrap;
            }
            .actions-left,
            .actions-right {
                display: flex;
                align-items: center;
                gap: 8px;
            }
            .action-icon-btn {
                display: inline-grid;
                place-items: center;
                width: 38px;
                height: 38px;
                padding: 0;
                border: 1px solid var(--neutral-d7d5e4, #d7d5e4);
                border-radius: 999px;
                background: transparent;
                box-shadow: none;
                text-shadow: none;
                color: var(--neutral-666666, #666666);
                transition:
                    background-color 150ms ease,
                    color 150ms ease,
                    border-color 150ms ease;
            }
            .action-icon-btn:hover:not(:disabled) {
                background: rgba(23, 23, 37, 0.06);
                color: var(--neutral-171717, #171717);
            }
            .action-icon {
                width: 18px;
                height: 18px;
                background: currentColor;
                -webkit-mask: var(--icon) center / contain no-repeat;
                mask: var(--icon) center / contain no-repeat;
            }

            @media (max-width: 700px) {
                .layout {
                    grid-template-columns: 1fr;
                }
                .rail {
                    display: none;
                }
                .content-scroll {
                    padding: 28px 20px 20px;
                }
                .actions-bar {
                    padding: 14px 20px 18px;
                }
            }
            @media (prefers-reduced-motion: reduce) {
                .skel,
                .status-dot.pulsing {
                    animation: none;
                }
            }

            /* Dark theme */
            :host-context([data-theme='dark']) dialog {
                color: #f2f2f5;
                background: #0e0e10;
            }
            :host-context([data-theme='dark']) .actions-bar {
                background: #0e0e10;
                border-top-color: rgba(255, 255, 255, 0.08);
            }
            :host-context([data-theme='dark']) .rail {
                background: #131317;
                border-right-color: rgba(255, 255, 255, 0.08);
            }
            :host-context([data-theme='dark']) :is(.rail-meta, .skeleton-banner, .error-msg) {
                color: #a1a1ad;
            }
            :host-context([data-theme='dark']) .rail-nav button {
                color: #b4b4c0;
            }
            :host-context([data-theme='dark']) .rail-nav button:hover:not(:disabled) {
                background: rgba(255, 255, 255, 0.06);
                color: #f2f2f5;
            }
            :host-context([data-theme='dark']) .rail-icon {
                background: #e4ff00;
            }
            :host-context([data-theme='dark']) .rail-nav button:disabled .rail-icon {
                background: currentColor;
            }
            :host-context([data-theme='dark']) .status-dot {
                background: #e4ff00;
            }
            :host-context([data-theme='dark']) .close:hover {
                background: rgba(255, 255, 255, 0.08);
            }
            :host-context([data-theme='dark']) .skeleton-section + .skeleton-section {
                border-top-color: rgba(255, 255, 255, 0.08);
            }
            :host-context([data-theme='dark']) .skel {
                background: linear-gradient(
                    90deg,
                    rgba(255, 255, 255, 0.05) 25%,
                    rgba(255, 255, 255, 0.11) 50%,
                    rgba(255, 255, 255, 0.05) 75%
                );
                background-size: 200% 100%;
            }
            :host-context([data-theme='dark']) .skel-bullet::before {
                background: rgba(255, 255, 255, 0.16);
            }
            :host-context([data-theme='dark']) .report-body {
                color: #e2e2ea;
            }
            :host-context([data-theme='dark']) .report-body :is(h1, h2, h3, strong) {
                color: #f4f4f7;
            }
            :host-context([data-theme='dark']) .report-body h2 {
                border-top-color: rgba(255, 255, 255, 0.08);
            }
            :host-context([data-theme='dark']) .report-body :is(code, pre) {
                background: #18181f;
            }
            :host-context([data-theme='dark']) .report-body a {
                color: #e4ff00;
            }
            :host-context([data-theme='dark']) .error-box {
                border-color: rgba(255, 145, 136, 0.28);
                background: rgba(255, 145, 136, 0.08);
            }
            :host-context([data-theme='dark']) .action-icon-btn {
                border-color: rgba(255, 255, 255, 0.14);
                color: #b8b8c4;
            }
            :host-context([data-theme='dark']) .action-icon-btn:hover:not(:disabled) {
                background: rgba(255, 255, 255, 0.08);
                border-color: rgba(255, 255, 255, 0.24);
                color: #f2f2f5;
            }
        `,
    ];

    constructor() {
        super();
        this.onExternalLink = () => {};
        this._sessionId = null;
        this._pollTimer = null;
        this._runToken = 0;
        this._polls = 0;
        this._autoTriggered = false;
        this._reset();
    }

    _reset() {
        this._status = 'loading';
        this._markdown = '';
        this._error = '';
        this._profile = 'interview';
        this._durationLabel = '';
        this._dashboardUrl = DEFAULT_DASHBOARD_URL;
        this._sections = ['Summary', 'Next Steps', 'Next Improvements'];
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        this._clearTimer();
        this._runToken++;
    }

    _clearTimer() {
        if (this._pollTimer) {
            clearTimeout(this._pollTimer);
            this._pollTimer = null;
        }
    }

    /** Opens the full-window report view for a finished Cloud session. */
    async open(sessionId, { profile = 'interview', elapsedSeconds = 0, dashboardUrl = DEFAULT_DASHBOARD_URL } = {}) {
        if (!sessionId) return;
        this._clearTimer();
        const token = ++this._runToken;
        this._sessionId = sessionId;
        this._polls = 0;
        this._autoTriggered = false;
        this._reset();
        this._profile = profile;
        this._durationLabel = formatDuration(elapsedSeconds);
        this._dashboardUrl = dashboardUrl || DEFAULT_DASHBOARD_URL;

        await this.updateComplete;
        const dialog = this.renderRoot.querySelector('dialog');
        if (dialog && !dialog.open) dialog.showModal();
        void this._pollReport(token);
    }

    close() {
        this._clearTimer();
        this._runToken++;
        this._sessionId = null;
        this.renderRoot.querySelector('dialog')?.close();
    }

    async _pollReport(token) {
        if (token !== this._runToken || !this._sessionId) return;
        const sessionId = this._sessionId;
        this._polls++;

        try {
            const data = await cheatingDaddy.reports.get(sessionId);
            if (token !== this._runToken) return;
            if (data?.dashboardUrl) this._dashboardUrl = data.dashboardUrl;

            if (data?.reportStatus === 'ready' && data.reportMarkdown) {
                this._applyReady(data.reportMarkdown);
                return;
            }
            if (data?.reportStatus === 'failed') {
                this._status = 'error';
                this._error = 'Could not generate your report automatically. You can try again below.';
                return;
            }
            // If the session is finished and auto-generation hasn't started after a few polls, kick it off once.
            if (data?.sessionStatus === 'finished' && !data.reportStatus && !this._autoTriggered && this._polls >= AUTO_GENERATE_AFTER_POLLS) {
                this._autoTriggered = true;
                void this._triggerGenerate(token, false);
                return;
            }
            if (this._polls >= MAX_POLLS) {
                this._status = 'error';
                this._error = 'Report generation is taking longer than expected. Try again or view it in History later.';
                return;
            }
            this._pollTimer = setTimeout(() => void this._pollReport(token), POLL_INTERVAL_MS);
        } catch (error) {
            if (token !== this._runToken) return;
            if (this._polls <= 2) {
                this._pollTimer = setTimeout(() => void this._pollReport(token), POLL_INTERVAL_MS);
                return;
            }
            this._status = 'error';
            this._error = error.message || 'Could not load the session report.';
        }
    }

    async _triggerGenerate(token, force) {
        if (token !== this._runToken || !this._sessionId) return;
        const sessionId = this._sessionId;
        this._clearTimer();
        this._status = 'loading';
        this._error = '';
        try {
            const data = await cheatingDaddy.reports.generate(sessionId, force);
            if (token !== this._runToken) return;
            if (data?.dashboardUrl) this._dashboardUrl = data.dashboardUrl;
            if (data?.reportStatus === 'ready' && data.reportMarkdown) {
                this._applyReady(data.reportMarkdown);
                return;
            }
            if (data?.reportStatus === 'failed') {
                this._status = 'error';
                this._error = 'Could not generate the report. Please try again.';
                return;
            }
            this._pollTimer = setTimeout(() => void this._pollReport(token), POLL_INTERVAL_MS);
        } catch (error) {
            if (token !== this._runToken) return;
            this._status = 'error';
            this._error = error.message || 'Could not generate the session report.';
        }
    }

    _retry(force = true) {
        if (!this._sessionId) return;
        this._polls = 0;
        this._autoTriggered = true;
        const token = ++this._runToken;
        void this._triggerGenerate(token, force);
    }

    _applyReady(markdown) {
        this._markdown = markdown;
        this._status = 'ready';
        this._error = '';
        const headings = [...markdown.matchAll(/^##\s+(.+)$/gm)].map(match => match[1].trim()).filter(Boolean);
        this._sections = headings.length ? headings : ['Summary', 'Next Steps', 'Next Improvements'];
    }

    _scrollToSection(index) {
        const headings = this.renderRoot.querySelectorAll('.report-body h2');
        headings[index]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    _handleReportClick(event) {
        const link = event.target.closest('a[href]');
        if (!link) return;
        event.preventDefault();
        const href = link.getAttribute('href');
        if (href && /^https?:\/\//i.test(href)) {
            this.onExternalLink(href);
        }
    }

    _renderSkeleton() {
        return html`
            <div class="skeleton-wrap" role="status" aria-live="polite" aria-label="Generating session report">
                <div class="skeleton-banner">
                    <span class="status-dot pulsing" aria-hidden="true"></span>
                    <span>Generating your session report…</span>
                </div>
                <div class="skeleton-section">
                    <div class="skel skel-heading" style="width: 120px;"></div>
                    <div class="skel skel-line" style="width: 100%;"></div>
                    <div class="skel skel-line" style="width: 94%;"></div>
                    <div class="skel skel-line" style="width: 72%;"></div>
                </div>
                <div class="skeleton-section">
                    <div class="skel skel-heading" style="width: 138px;"></div>
                    <div class="skel-bullet"><div class="skel skel-line" style="max-width: 92%;"></div></div>
                    <div class="skel-bullet"><div class="skel skel-line" style="max-width: 84%;"></div></div>
                    <div class="skel-bullet"><div class="skel skel-line" style="max-width: 78%;"></div></div>
                </div>
                <div class="skeleton-section">
                    <div class="skel skel-heading" style="width: 176px;"></div>
                    <div class="skel-bullet"><div class="skel skel-line" style="max-width: 96%;"></div></div>
                    <div class="skel-bullet"><div class="skel skel-line" style="max-width: 88%;"></div></div>
                    <div class="skel-bullet"><div class="skel skel-line" style="max-width: 70%;"></div></div>
                </div>
            </div>
        `;
    }

    render() {
        const profileLabel = PROFILE_LABELS[this._profile] || 'Cloud Session';
        const meta = this._durationLabel ? `${profileLabel} · ${this._durationLabel}` : profileLabel;

        return html`<dialog
            aria-labelledby="report-title"
            @cancel=${event => {
                event.preventDefault();
                this.close();
            }}
        >
            <div class="layout">
                <aside class="rail">
                    <h2 id="report-title">Session report</h2>
                    <p class="rail-meta">${meta}</p>
                    <ul class="rail-nav" aria-label="Report sections">
                        ${this._sections.map(
                            (section, index) => html`
                                <li>
                                    <button
                                        type="button"
                                        class="brand-segment"
                                        ?disabled=${this._status !== 'ready'}
                                        @click=${() => this._scrollToSection(index)}
                                    >
                                        <span
                                            class="rail-icon"
                                            style="--icon: url('${sectionIconUrl(section, index)}')"
                                            aria-hidden="true"
                                        ></span>
                                        <span>${section}</span>
                                    </button>
                                </li>
                            `
                        )}
                    </ul>
                </aside>
                <div class="content">
                    <button class="close brand-segment" type="button" aria-label="Close" @click=${() => this.close()}>
                        <svg width="18" height="18" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d=${CLOSE_PATH} /></svg>
                    </button>
                    <div class="content-scroll">
                        <div class="content-inner">
                            ${
                                this._status === 'loading'
                                    ? this._renderSkeleton()
                                    : this._status === 'error'
                                      ? html`
                                            <div class="error-box" role="alert">
                                                <h3 class="error-title">Could not load session report</h3>
                                                <p class="error-msg">${this._error}</p>
                                                <div>
                                                    <button class="btn-primary" type="button" @click=${() => this._retry(true)}>Try again</button>
                                                </div>
                                            </div>
                                        `
                                      : html`<div
                                            class="report-body"
                                            .innerHTML=${renderMarkdown(this._markdown)}
                                            @click=${this._handleReportClick}
                                        ></div>`
                            }
                        </div>
                    </div>
                    <div class="actions-bar">
                        <div class="actions">
                            <div class="actions-left">
                                ${
                                    this._status === 'ready'
                                        ? html`<button
                                              class="action-icon-btn brand-segment"
                                              type="button"
                                              title="Regenerate report"
                                              aria-label="Regenerate report"
                                              @click=${() => this._retry(true)}
                                          >
                                              <span
                                                  class="action-icon"
                                                  style="--icon: url('assets/svg/regenerate.svg')"
                                                  aria-hidden="true"
                                              ></span>
                                          </button>`
                                        : ''
                                }
                                <button
                                    class="action-icon-btn brand-segment"
                                    type="button"
                                    title="Open on Web"
                                    aria-label="Open on Web"
                                    @click=${() => this.onExternalLink(this._dashboardUrl)}
                                >
                                    <span
                                        class="action-icon"
                                        style="--icon: url('assets/svg/external-link.svg')"
                                        aria-hidden="true"
                                    ></span>
                                </button>
                            </div>
                            <div class="actions-right">
                                <button class="btn-primary" type="button" @click=${() => this.close()}>Done</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </dialog>`;
    }
}

customElements.define('session-report-dialog', SessionReportDialog);
