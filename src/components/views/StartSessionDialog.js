import { html, css, LitElement } from '../../assets/lit-core-2.7.4.min.js';
import { brandStyles } from '../brandStyles.js';

// Full-window Cloud start flow: profile, context/JD, and resume (step 1); call platform, answer style, and custom instructions (step 2).
// open() resolves to the choices, or null if cancelled. Context/JD and resume are per session; profile, platform,
// answer style, and custom instructions are remembered in local preferences. Everything is optional.

const ZOOM_FIXES_URL = 'https://cheatingdaddy.com/help/zoom-fixes';
const ACCEPT = '.pdf,.docx,.txt,.md';
const MAX_BYTES = 5 * 1024 * 1024;

// Phosphor Icons (regular), MIT.
const icon = (d, size = 18) =>
    html`<svg width=${size} height=${size} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d=${d} /></svg>`;
const ICONS = {
    info: 'M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm16-40a8,8,0,0,1-8,8,16,16,0,0,1-16-16V128a8,8,0,0,1,0-16,16,16,0,0,1,16,16v40A8,8,0,0,1,144,176ZM112,84a12,12,0,1,1,12,12A12,12,0,0,1,112,84Z',
    warning:
        'M236.8,188.09,149.35,36.22h0a24.76,24.76,0,0,0-42.7,0L19.2,188.09a23.51,23.51,0,0,0,0,23.72A24.35,24.35,0,0,0,40.55,224h174.9a24.35,24.35,0,0,0,21.33-12.19A23.51,23.51,0,0,0,236.8,188.09ZM222.93,203.8a8.5,8.5,0,0,1-7.48,4.2H40.55a8.5,8.5,0,0,1-7.48-4.2,7.59,7.59,0,0,1,0-7.72L120.52,44.21a8.75,8.75,0,0,1,15,0l87.45,151.87A7.59,7.59,0,0,1,222.93,203.8ZM120,144V104a8,8,0,0,1,16,0v40a8,8,0,0,1-16,0Zm20,36a12,12,0,1,1-12-12A12,12,0,0,1,140,180Z',
    upload: 'M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-42.34-77.66a8,8,0,0,1-11.32,11.32L136,139.31V184a8,8,0,0,1-16,0V139.31l-10.34,10.35a8,8,0,0,1-11.32-11.32l24-24a8,8,0,0,1,11.32,0Z',
    file: 'M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z',
    close: 'M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z',
};
// Meeting app logos from the internal icon pack (solid-rounded), in src/assets/svg. Drawn as a mask so they take the text color.
const PLATFORM_SVGS = { zoom: 'assets/svg/zoom.svg', meet: 'assets/svg/google.svg', teams: 'assets/svg/teams.svg', other: 'assets/svg/more.svg' };
const platformIcon = id =>
    PLATFORM_SVGS[id] ? html`<span class="pack-icon" style="--icon: url('${PLATFORM_SVGS[id]}')" aria-hidden="true"></span>` : icon(ICONS[id], 22);

const PROFILES = [
    { value: 'interview', label: 'Job Interview' },
    { value: 'sales', label: 'Sales Call' },
    { value: 'meeting', label: 'Business Meeting' },
    { value: 'presentation', label: 'Presentation' },
    { value: 'negotiation', label: 'Negotiation' },
    { value: 'exam', label: 'Exam Assistant' },
];
const PROFILE_VALUES = PROFILES.map(p => p.value);

const PLATFORMS = [
    { id: 'zoom', label: 'Zoom' },
    { id: 'meet', label: 'Google Meet' },
    { id: 'teams', label: 'Microsoft Teams' },
    { id: 'other', label: 'Other' },
];
const LENGTHS = [
    { id: 'short', label: 'Short' },
    { id: 'normal', label: 'Normal' },
    { id: 'long', label: 'Long' },
];

export class StartSessionDialog extends LitElement {
    static properties = {
        onExternalLink: { type: Function },
        _step: { state: true },
        _profile: { state: true },
        _jobDescription: { state: true },
        _customPrompt: { state: true },
        _resume: { state: true },
        _lastResume: { state: true },
        _platform: { state: true },
        _answerLength: { state: true },
        _bulletPoints: { state: true },
        _dragging: { state: true },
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
            .rail p {
                margin: 8px 0 28px;
                font-size: 13px;
                line-height: 1.5;
                color: var(--neutral-666666, #666666);
            }
            .steps {
                display: grid;
                gap: 6px;
                margin: 0;
                padding: 0;
                list-style: none;
            }
            .step-btn {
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
                font-size: 14px;
                color: var(--neutral-666666, #666666);
                text-align: left;
                -webkit-app-region: no-drag;
                transition: background-color 150ms ease;
            }
            .step-btn:hover {
                background: rgba(23, 23, 37, 0.05);
            }
            .steps li[aria-current='step'] .step-btn {
                background: rgba(22, 72, 229, 0.08);
                color: inherit;
                font-weight: 500;
            }
            .step-dot {
                display: grid;
                place-items: center;
                width: 22px;
                height: 22px;
                color: var(--neutral-a1a1aa, #a1a1aa);
            }
            .steps li[aria-current='step'] .step-dot,
            .steps li.done .step-dot {
                color: #1648e5;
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
                max-width: 600px;
                margin: 0 auto;
                display: flex;
                flex-direction: column;
                gap: 18px;
            }
            .content-inner :is(button, input, textarea, select, label, .dropzone),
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
            .field {
                display: grid;
                gap: 8px;
            }
            .label {
                font-size: 14px;
                font-weight: 500;
            }
            .hint {
                margin: 0;
                font-size: 12px;
                line-height: 1.5;
                color: var(--neutral-666666, #666666);
            }
            .profile-select {
                width: 100%;
                min-height: 40px;
            }
            textarea {
                box-sizing: border-box;
                width: 100%;
                height: 150px;
                resize: none;
            }
            textarea.instructions {
                height: 104px;
            }
            .resume-row {
                display: grid;
                grid-template-columns: minmax(0, 1fr) 196px;
                gap: 10px;
                align-items: stretch;
            }
            .dropzone {
                display: flex;
                align-items: center;
                gap: 12px;
                min-width: 0;
                min-height: 92px;
                padding: 16px;
                border: 1px dashed var(--neutral-cacad3, #cacad3);
                border-radius: 12px;
                font-size: 13px;
                cursor: pointer;
            }
            .last-resume {
                display: flex;
                flex-direction: column;
                align-items: stretch;
                gap: 8px;
                min-width: 0;
                height: 92px;
                padding: 10px 0 0 12px;
                border: 1px solid var(--neutral-d7d5e4, #d7d5e4);
                border-radius: 12px;
                background: var(--neutral-fafafa, #fafafa);
                box-shadow: none;
                text-shadow: none;
                color: inherit;
                text-align: left;
                overflow: hidden;
                transition:
                    background-color 150ms ease,
                    border-color 150ms ease;
            }
            .last-resume:hover {
                border-color: #1648e5;
                background: #1648e508;
            }
            .last-resume-title {
                padding-right: 12px;
                font-size: 12px;
                font-weight: 500;
                line-height: 1.3;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .last-resume-preview {
                flex: 1;
                min-height: 0;
                margin-left: 14px;
                padding: 6px 8px;
                border-top: 1px solid var(--neutral-e2e2e8, #e2e2e8);
                border-left: 1px solid var(--neutral-e2e2e8, #e2e2e8);
                border-top-left-radius: 8px;
                background: var(--neutral-ffffff, #ffffff);
                color: var(--neutral-666666, #666666);
                font-size: 10px;
                line-height: 1.38;
                overflow: hidden;
            }
            .last-resume-preview-text {
                display: -webkit-box;
                -webkit-line-clamp: 3;
                -webkit-box-orient: vertical;
                overflow: hidden;
                white-space: pre-line;
                word-break: break-word;
            }
            .dropzone.dragging {
                border-color: #1648e5;
                background: #1648e50d;
            }
            .dropzone.error {
                border-color: #b42318;
            }
            .dropzone .grow {
                flex: 1;
                min-width: 0;
            }
            .dropzone .name {
                font-weight: 500;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            .link-button {
                padding: 4px 8px;
                border: 0;
                background: none;
                box-shadow: none;
                text-shadow: none;
                color: #1648e5;
                font-size: 13px;
            }
            .platforms {
                display: grid;
                grid-template-columns: repeat(4, 1fr);
                gap: 8px;
            }
            .platform {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 6px;
                padding: 12px 6px;
                border: 1px solid var(--neutral-d7d5e4, #d7d5e4);
                border-radius: 12px;
                background: none;
                box-shadow: none;
                text-shadow: none;
                color: inherit;
                font-size: 12px;
            }
            .pack-icon {
                width: 22px;
                height: 22px;
                background: currentColor;
                -webkit-mask: var(--icon) center / contain no-repeat;
                mask: var(--icon) center / contain no-repeat;
            }
            .pack-icon.step-icon {
                width: 20px;
                height: 20px;
            }
            .platform[aria-checked='true'] {
                border-color: #1648e5;
                box-shadow: 0 0 0 1px #1648e5;
            }
            .note {
                display: flex;
                gap: 10px;
                padding: 12px;
                border-radius: 12px;
                font-size: 12px;
                line-height: 1.5;
                background: #1648e50d;
            }
            .note svg {
                flex-shrink: 0;
                margin-top: 1px;
                color: #1648e5;
            }
            .note.warning {
                background: #b4530914;
            }
            .note.warning svg {
                color: #b45309;
            }
            .style-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 16px;
                flex-wrap: wrap;
            }
            .tabs {
                display: inline-flex;
                gap: 4px;
                padding: 4px;
                border-radius: 10px;
                background: var(--neutral-f2f2f5, #f2f2f5);
            }
            .tabs button {
                padding: 6px 16px;
                border: 0;
                border-radius: 7px;
                background: none;
                box-shadow: none;
                text-shadow: none;
                color: inherit;
                font-size: 13px;
            }
            .tabs button[aria-checked='true'] {
                background: var(--neutral-ffffff, #ffffff);
                box-shadow: 0 1px 3px #0000001f;
                font-weight: 500;
            }
            .toggle {
                display: inline-flex;
                align-items: center;
                gap: 10px;
                font-size: 14px;
                cursor: pointer;
            }
            .actions {
                width: 100%;
                max-width: 600px;
                margin: 0 auto;
                display: flex;
                justify-content: flex-end;
                gap: 12px;
            }
            .actions .secondary {
                background: none;
                border: 0;
                box-shadow: none;
                text-shadow: none;
                color: inherit;
                padding: 8px 12px;
            }
            .sr-only {
                position: absolute;
                width: 1px;
                height: 1px;
                overflow: hidden;
                clip: rect(0 0 0 0);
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
                .platforms {
                    grid-template-columns: repeat(2, 1fr);
                }
            }
            @media (max-width: 560px) {
                .resume-row {
                    grid-template-columns: 1fr;
                }
            }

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
            :host-context([data-theme='dark']) .step-btn {
                color: #a8a8b4;
            }
            :host-context([data-theme='dark']) .step-btn:hover {
                background: rgba(255, 255, 255, 0.05);
            }
            :host-context([data-theme='dark']) .steps li[aria-current='step'] .step-btn {
                background: rgba(255, 255, 255, 0.08);
                color: #f2f2f5;
            }
            :host-context([data-theme='dark']) .close:hover {
                background: rgba(255, 255, 255, 0.08);
            }
            :host-context([data-theme='dark']) :is(.rail p, .hint) {
                color: #a1a1ad;
            }
            :host-context([data-theme='dark']) :is(textarea, select.profile-select) {
                background: linear-gradient(180deg, #131317, #17171c);
                border-color: rgba(255, 255, 255, 0.12);
                box-shadow:
                    inset 0 2px 3px rgba(0, 0, 0, 0.4),
                    0 1px 0 rgba(255, 255, 255, 0.05);
                color: #f2f2f5;
            }
            :host-context([data-theme='dark']) .dropzone {
                background: #141418;
                border-color: rgba(255, 255, 255, 0.16);
            }
            :host-context([data-theme='dark']) .dropzone:hover {
                background: #18181e;
                border-color: rgba(255, 255, 255, 0.26);
            }
            :host-context([data-theme='dark']) .last-resume {
                background: #141418;
                border-color: rgba(255, 255, 255, 0.14);
                color: #f2f2f5;
            }
            :host-context([data-theme='dark']) .last-resume:hover {
                background: #18181e;
                border-color: rgba(255, 255, 255, 0.26);
            }
            :host-context([data-theme='dark']) .last-resume-preview {
                background: #1e1e25;
                border-top-color: rgba(255, 255, 255, 0.1);
                border-left-color: rgba(255, 255, 255, 0.1);
                color: #b4b4c2;
            }
            :host-context([data-theme='dark']) .platform {
                background: rgba(255, 255, 255, 0.03);
                border-color: rgba(255, 255, 255, 0.11);
            }
            :host-context([data-theme='dark']) .platform:hover {
                background: rgba(255, 255, 255, 0.06);
                border-color: rgba(255, 255, 255, 0.18);
            }
            :host-context([data-theme='dark']) .step-dot {
                color: #7c7c8a;
            }
            :host-context([data-theme='dark']) :is(.steps li[aria-current='step'] .step-dot, .steps li.done .step-dot) {
                color: #e4ff00;
            }
            :host-context([data-theme='dark']) .platform[aria-checked='true'],
            :host-context([data-theme='dark']) .dropzone.dragging {
                background: rgba(228, 255, 0, 0.08);
                border-color: #e4ff00;
                box-shadow: 0 0 0 1px #e4ff00;
            }
            :host-context([data-theme='dark']) .link-button,
            :host-context([data-theme='dark']) .note svg {
                color: #e4ff00;
            }
            :host-context([data-theme='dark']) .note {
                background: rgba(228, 255, 0, 0.07);
                border: 1px solid rgba(228, 255, 0, 0.18);
            }
            :host-context([data-theme='dark']) .note.warning {
                background: rgba(245, 158, 11, 0.12);
                border: 1px solid rgba(245, 158, 11, 0.24);
            }
            :host-context([data-theme='dark']) .note.warning svg {
                color: #f59e0b;
            }
            :host-context([data-theme='dark']) .tabs {
                background: #16161b;
                border: 1px solid rgba(255, 255, 255, 0.08);
            }
            :host-context([data-theme='dark']) .tabs button[aria-checked='true'] {
                background: #2b2b34;
                box-shadow:
                    inset 0 1px 0 rgba(255, 255, 255, 0.1),
                    0 1px 3px rgba(0, 0, 0, 0.4);
            }
            :host-context([data-theme='dark']) .actions .secondary {
                color: #c2c2ce;
            }
            :host-context([data-theme='dark']) .actions .secondary:hover {
                color: #f2f2f5;
            }
        `,
    ];

    constructor() {
        super();
        this._resolve = null;
        this._customPromptTimer = null;
        this.onExternalLink = () => {};
        this._reset();
    }

    _onCustomPromptInput(value) {
        this._customPrompt = value;
        clearTimeout(this._customPromptTimer);
        this._customPromptTimer = setTimeout(() => {
            this._customPromptTimer = null;
            void cheatingDaddy.storage.updatePreference('customPrompt', this._customPrompt).catch(() => {});
        }, 150);
    }

    _flushCustomPrompt() {
        if (!this._customPromptTimer) return null;
        clearTimeout(this._customPromptTimer);
        this._customPromptTimer = null;
        return cheatingDaddy.storage.updatePreference('customPrompt', this._customPrompt).catch(() => {});
    }

    _reset() {
        this._step = 1;
        this._profile = 'interview';
        this._jobDescription = '';
        this._customPrompt = '';
        this._resume = null; // { state: 'parsing' | 'ready' | 'error', name, uploadId?, markdown?, error? }
        this._lastResume = null; // { uploadId, fileName, markdown }
        this._dragging = false;
        this._parseToken = 0;
    }

    /** Shows the dialog. Resolves to the session details, or null if the user cancels. */
    async open() {
        if (this._resolve) return null;
        this._reset();
        const [prefs, lastResume] = await Promise.all([
            cheatingDaddy.storage.getPreferences().catch(() => ({})),
            cheatingDaddy.documents.last().catch(() => null),
        ]);
        this._lastResume = lastResume;
        this._profile = PROFILE_VALUES.includes(prefs.selectedProfile) ? prefs.selectedProfile : 'interview';
        this._customPrompt = typeof prefs.customPrompt === 'string' ? prefs.customPrompt : '';
        this._platform = ['zoom', 'meet', 'teams', 'other'].includes(prefs.meetingPlatform) ? prefs.meetingPlatform : '';
        this._answerLength = ['short', 'normal', 'long'].includes(prefs.answerLength) ? prefs.answerLength : 'normal';
        this._bulletPoints = prefs.bulletPoints !== false;
        const result = new Promise(resolve => (this._resolve = resolve));
        await this.updateComplete;
        this.renderRoot.querySelector('dialog').showModal();
        return result;
    }

    _finish(value) {
        void this._flushCustomPrompt();
        this.renderRoot.querySelector('dialog')?.close();
        const resolve = this._resolve;
        this._resolve = null;
        this._parseToken++;
        resolve?.(value);
    }

    async _start() {
        if (this._resume?.state === 'parsing') return;
        clearTimeout(this._customPromptTimer);
        this._customPromptTimer = null;
        await Promise.all([
            cheatingDaddy.storage.updatePreference('selectedProfile', this._profile),
            cheatingDaddy.storage.updatePreference('customPrompt', this._customPrompt),
            cheatingDaddy.storage.updatePreference('meetingPlatform', this._platform || ''),
            cheatingDaddy.storage.updatePreference('answerLength', this._answerLength),
            cheatingDaddy.storage.updatePreference('bulletPoints', this._bulletPoints),
        ]).catch(() => {});
        const details = {
            profile: this._profile,
            answerLength: this._answerLength,
            bulletPoints: this._bulletPoints,
        };
        if (this._platform) details.platform = this._platform;
        if (this._jobDescription.trim()) details.jobDescription = this._jobDescription.trim();
        if (this._resume?.state === 'ready') {
            details.resumeUploadId = this._resume.uploadId;
            details.resumeFileName = this._resume.name;
        }
        this._finish(details);
    }

    async _chooseFile(file) {
        if (!file) return;
        const ext = file.name.split('.').pop().toLowerCase();
        if (!['pdf', 'docx', 'txt', 'md'].includes(ext)) {
            this._resume = { state: 'error', name: file.name, error: 'Upload a PDF, DOCX, TXT or MD file.' };
            return;
        }
        if (file.size > MAX_BYTES) {
            this._resume = { state: 'error', name: file.name, error: 'Files can be up to 5 MB.' };
            return;
        }
        const token = ++this._parseToken;
        this._resume = { state: 'parsing', name: file.name };
        try {
            const parsed = await cheatingDaddy.documents.parse(file);
            if (token !== this._parseToken) return;
            const fileName = parsed.fileName || file.name;
            this._lastResume = { uploadId: parsed.uploadId, fileName, markdown: parsed.markdown };
            this._resume = { state: 'ready', name: fileName, uploadId: parsed.uploadId, markdown: parsed.markdown };
        } catch (error) {
            if (token !== this._parseToken) return;
            this._resume = { state: 'error', name: file.name, error: error.message || 'This file could not be read.' };
        }
    }

    _removeResume() {
        this._parseToken++;
        this._resume = null;
    }

    _useLastResume() {
        const last = this._lastResume;
        if (!last) return;
        this._parseToken++;
        this._resume = { state: 'ready', name: last.fileName, uploadId: last.uploadId, markdown: last.markdown };
    }

    _resumePreviewText(markdown) {
        if (typeof markdown !== 'string') return '';
        return markdown
            .split('\n')
            .map(line =>
                line
                    .replace(/^\s*#{1,6}\s+/, '')
                    .replace(/^\s*[-*+>]\s+/, '')
                    .replace(/[*_`]/g, '')
                    .trim()
            )
            .filter(Boolean)
            .slice(0, 5)
            .join('\n')
            .slice(0, 180);
    }

    _onDrop(event) {
        event.preventDefault();
        this._dragging = false;
        this._chooseFile(event.dataTransfer?.files?.[0]);
    }

    _renderResume() {
        const resume = this._resume;
        const last = !resume ? this._lastResume : null;
        const isInterview = this._profile === 'interview';
        const pick = () => this.renderRoot.querySelector('#resume-file').click();
        const dropzone = html`
            <div
                class="dropzone ${this._dragging ? 'dragging' : ''} ${resume?.state === 'error' ? 'error' : ''}"
                role="button"
                tabindex="0"
                @click=${event => {
                    if (!event.target.closest('button') && resume?.state !== 'parsing') pick();
                }}
                @keydown=${event => {
                    if ((event.key === 'Enter' || event.key === ' ') && event.target === event.currentTarget) {
                        event.preventDefault();
                        pick();
                    }
                }}
                @dragover=${event => {
                    event.preventDefault();
                    this._dragging = true;
                }}
                @dragleave=${() => (this._dragging = false)}
                @drop=${this._onDrop}
            >
                ${icon(resume?.state === 'ready' ? ICONS.file : ICONS.upload, 22)}
                <div class="grow">
                    ${
                        !resume
                            ? html`<div class="name">${isInterview ? 'Drop your resume here or click to choose' : 'Drop a document here or click to choose'}</div>
                                  <div class="hint">PDF, DOCX, TXT or MD, up to 5 MB</div>`
                            : html`<div class="name">${resume.name}</div>
                                  <div class="hint" role="status">
                                      ${resume.state === 'parsing' ? 'Reading file…' : resume.state === 'ready' ? 'Ready' : resume.error}
                                  </div>`
                    }
                </div>
                ${
                    resume && resume.state !== 'parsing'
                        ? html`<button class="link-button brand-segment" type="button" @click=${this._removeResume}>Remove</button>`
                        : ''
                }
            </div>
        `;
        return html`
            ${
                last
                    ? html`<div class="resume-row">
                          ${dropzone}
                          <button
                              class="last-resume brand-segment"
                              type="button"
                              title=${last.fileName}
                              aria-label=${`Use last resume: ${last.fileName}`}
                              @click=${this._useLastResume}
                          >
                              <span class="last-resume-title">Use last resume</span>
                              <span class="last-resume-preview" aria-hidden="true">
                                  <span class="last-resume-preview-text">${this._resumePreviewText(last.markdown) || last.fileName}</span>
                              </span>
                          </button>
                      </div>`
                    : dropzone
            }
            <input
                id="resume-file"
                class="sr-only"
                type="file"
                accept=${ACCEPT}
                tabindex="-1"
                aria-hidden="true"
                @change=${event => {
                    this._chooseFile(event.target.files?.[0]);
                    event.target.value = '';
                }}
            />
        `;
    }

    _renderDetails() {
        const isInterview = this._profile === 'interview';
        const contextLabel = isInterview ? 'Job description' : this._profile === 'exam' ? 'Exam context' : 'Call context';
        const contextPlaceholder = isInterview
            ? 'Paste the job description (optional)'
            : 'Paste notes, agenda, or background for this session (optional)';
        return html`
            <div class="field">
                <label class="label" for="session-profile">Profile</label>
                <select
                    id="session-profile"
                    class="control profile-select"
                    .value=${this._profile}
                    @change=${event => (this._profile = event.target.value)}
                >
                    ${PROFILES.map(profile => html`<option value=${profile.value}>${profile.label}</option>`)}
                </select>
            </div>
            <div class="field">
                <label class="label" for="job-description">${contextLabel}</label>
                <textarea
                    id="job-description"
                    autofocus
                    maxlength="20000"
                    placeholder=${contextPlaceholder}
                    .value=${this._jobDescription}
                    @input=${event => (this._jobDescription = event.target.value)}
                ></textarea>
            </div>
            <div class="field">
                <span class="label" id="resume-label">${isInterview ? 'Resume' : 'Document'}</span>
                ${this._renderResume()}
            </div>
        `;
    }

    _renderPreferences() {
        const isMac = cheatingDaddy.isMacOS || navigator.platform.includes('Mac');
        return html`
            <div class="field">
                <span class="label" id="platform-label">Where is your call?</span>
                <div class="platforms" role="radiogroup" aria-labelledby="platform-label">
                    ${PLATFORMS.map(
                        p =>
                            html`<button
                                class="platform brand-segment"
                                type="button"
                                role="radio"
                                aria-checked=${String(this._platform === p.id)}
                                @click=${() => (this._platform = p.id)}
                            >
                                ${platformIcon(p.id)}<span>${p.label}</span>
                            </button>`
                    )}
                </div>
            </div>
            <div class="note">
                ${icon(ICONS.info, 16)}
                <span>For the best results, join your call from a web browser instead of the desktop app.</span>
            </div>
            ${
                this._platform === 'zoom' && isMac
                    ? html`<div class="note warning" role="alert">
                          ${icon(ICONS.warning, 16)}
                          <span
                              >Zoom on macOS can show hidden windows when you share your screen. Turn on Advanced capture with window filtering in
                              Zoom's settings.
                              <button class="link-button brand-segment" type="button" @click=${() => this.onExternalLink(ZOOM_FIXES_URL)}>
                                  How to fix it
                              </button></span
                          >
                      </div>`
                    : ''
            }
            <div class="field">
                <span class="label" id="length-label">Answer length</span>
                <div class="style-row">
                    <div class="tabs" role="radiogroup" aria-labelledby="length-label">
                        ${LENGTHS.map(
                            l =>
                                html`<button
                                    class="brand-segment"
                                    type="button"
                                    role="radio"
                                    aria-checked=${String(this._answerLength === l.id)}
                                    @click=${() => (this._answerLength = l.id)}
                                >
                                    ${l.label}
                                </button>`
                        )}
                    </div>
                    <label class="toggle">
                        <input type="checkbox" .checked=${this._bulletPoints} @change=${event => (this._bulletPoints = event.target.checked)} />
                        More bullet points
                    </label>
                </div>
            </div>
            <div class="field">
                <label class="label" for="custom-instructions">Custom instructions</label>
                <textarea
                    id="custom-instructions"
                    class="instructions"
                    maxlength="32000"
                    placeholder="Preferred coding language, tone, or rules to follow in every session (optional)"
                    .value=${this._customPrompt}
                    @input=${event => this._onCustomPromptInput(event.target.value)}
                ></textarea>
            </div>
        `;
    }

    _renderActions() {
        return this._step === 1
            ? html`
                  <button class="secondary brand-segment" type="button" @click=${() => this._finish(null)}>Cancel</button>
                  <button class="btn-primary" type="button" @click=${() => (this._step = 2)}>Next</button>
              `
            : html`
                  <button class="secondary brand-segment" type="button" @click=${() => (this._step = 1)}>Back</button>
                  <button class="btn-primary" type="button" ?disabled=${this._resume?.state === 'parsing'} @click=${this._start}>
                      ${this._resume?.state === 'parsing' ? 'Reading file…' : 'Start session'}
                  </button>
              `;
    }

    render() {
        return html`<dialog
            aria-labelledby="start-title"
            @cancel=${event => {
                event.preventDefault();
                this._finish(null);
            }}
            @dragover=${event => event.preventDefault()}
            @drop=${event => event.preventDefault()}
        >
            <div class="layout">
                <aside class="rail">
                    <h2 id="start-title">Start session</h2>
                    <p>Add details for this call. Everything is optional.</p>
                    <ol class="steps">
                        <li class=${this._step > 1 ? 'done' : ''} aria-current=${this._step === 1 ? 'step' : 'false'}>
                            <button class="step-btn brand-segment" type="button" @click=${() => (this._step = 1)}>
                                <span class="step-dot"
                                    ><span class="pack-icon step-icon" style="--icon: url('assets/svg/details.svg')" aria-hidden="true"></span
                                ></span>
                                Details
                            </button>
                        </li>
                        <li aria-current=${this._step === 2 ? 'step' : 'false'}>
                            <button class="step-btn brand-segment" type="button" @click=${() => (this._step = 2)}>
                                <span class="step-dot"
                                    ><span class="pack-icon step-icon" style="--icon: url('assets/svg/preferences.svg')" aria-hidden="true"></span
                                ></span>
                                Preferences
                            </button>
                        </li>
                    </ol>
                </aside>
                <div class="content">
                    <button class="close brand-segment" type="button" aria-label="Close" @click=${() => this._finish(null)}>
                        ${icon(ICONS.close)}
                    </button>
                    <div class="content-scroll">
                        <div class="content-inner">${this._step === 1 ? this._renderDetails() : this._renderPreferences()}</div>
                    </div>
                    <div class="actions-bar">
                        <div class="actions">${this._renderActions()}</div>
                    </div>
                </div>
            </div>
        </dialog>`;
    }
}

customElements.define('start-session-dialog', StartSessionDialog);
