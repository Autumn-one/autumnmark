import type I18n from '../i18n';

function landscape(top: string, bottom: string, artwork: string): string {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="480" viewBox="0 0 360 240">'
        + `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>`
        + `<path fill="url(#sky)" d="M0 0h360v240H0z"/>${artwork}</svg>`;
    return `data:image/svg+xml;base64,${btoa(svg)}`;
}

function mountains(night: boolean) {
    const [top, bottom, rock, snow, ridge, valley] = night
        ? ['#12234b', '#70b7c6', '#40698d', '#b8dfeb', '#284968', '#17263f']
        : ['#f39386', '#ffebaf', '#c96c62', '#ffddba', '#8c4c5c', '#423654'];
    const sky = night
        ? [
                '<path fill="#fff5d7" d="M263 40a30 30 0 1 0 32 40 31 31 0 0 1-32-40"/>',
                '<path stroke="#d5f0ff" stroke-width="2.5" stroke-linecap="round" d="M45 82h0M72 42h0M121 65h0M153 27h0M224 86h0M290 29h0M322 65h0M92 94h0"/>',
                '<path fill="#fff5d7" d="m211 37 1.5 6 6 1.5-6 1.5-1.5 6-1.5-6-6-1.5 6-1.5z"/>',
            ]
        : [
                '<circle cx="99" cy="89" r="40" fill="#fff7d2"/>',
                '<path stroke="#fff7d2" stroke-width="2" stroke-linecap="round" d="M34 91h47m43-15h40m97 4h40"/>',
            ];
    const artwork = [
        ...sky,
        `<path fill="${rock}" d="M0 164 64 106 108 143 174 74 259 162 322 103 360 141V240H0"/>`,
        `<path fill="${snow}" d="m134 116 40-42 49 51-36-22-8 12-13-14z"/>`,
        `<path fill="${ridge}" d="M0 130 77 158 130 148 210 185 302 142 360 119V240H0"/>`,
        `<path fill="${valley}" d="M0 165Q82 168 170 208Q300 165 360 172V240H0"/>`,
    ];
    return landscape(top, bottom, artwork.join(''));
}

export function comparisonSamples(i18n: I18n): string[] {
    return [`![${i18n.t('Before')}](${mountains(false)})`, `![${i18n.t('After')}](${mountains(true)})`];
}

export function gallerySamples(i18n: I18n): string[] {
    const lake = landscape('#71bcc6', '#fff3be', '<circle cx="131" cy="88" r="28" fill="#fff6c9"/>'
        + '<path fill="#4c9092" d="M0 72Q85 85 155 142L240 97 360 114V161H0"/>'
        + '<path fill="#277276" d="M0 96Q75 111 102 147Q257 151 360 67V165H0"/>'
        + '<path fill="#85ccbe" d="M0 156H360V240H0"/>'
        + '<path stroke="#daf2ce" stroke-width="3" d="M90 170h69m-48 9h68m-84 12h41m37 8h30"/>'
        + '<path fill="#154952" d="M0 240V184Q65 199 111 240M199 240Q299 175 360 153V240M271 202l17-37h-9l15-29h-7l12-31 13 31h-7l15 29h-9l17 37M298 186l21-51h-12l20-41h-8l15-35 16 35h-8l18 41h-10l10 51"/>');
    const dunes = landscape('#243460', '#d298a1', '<path fill="#fff4ce" d="M252 38a36 36 0 1 0 42 46 37 37 0 0 1-42-46"/>'
        + '<path stroke="#ffecbd" stroke-width="3" stroke-linecap="round" d="M75 80h0m54-39h0m48 59h0m40-69h0m93 16h0M43 44h0"/>'
        + '<path fill="#dc8a88" d="M0 173Q72 154 126 118Q270 142 360 161V240H0"/>'
        + '<path fill="#985072" d="M0 173Q72 154 126 118Q105 176 207 193L0 240"/>'
        + '<path fill="#643e68" d="M0 209Q157 177 228 147Q300 119 360 138V240H0"/>'
        + '<path fill="#342d55" d="M0 226Q226 223 360 161V240H0"/>');
    return [
        `![${i18n.t('Dawn in the mountains')}](${mountains(false)})`,
        `![${i18n.t('Pines by the lake')}](${lake})`,
        `![${i18n.t('Moonlit dunes')}](${dunes})`,
    ];
}
