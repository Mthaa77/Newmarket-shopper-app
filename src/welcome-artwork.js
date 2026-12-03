export function welcomeArtwork() {
  return `<svg class="welcome-artwork" viewBox="0 0 760 700" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="welcome-arch-edge" x1="200" y1="126" x2="602" y2="599" gradientUnits="userSpaceOnUse">
        <stop stop-color="#fff0c8"/><stop offset=".37" stop-color="#d5c296"/>
        <stop offset=".68" stop-color="#82ddd1"/><stop offset="1" stop-color="#42c0bb" stop-opacity=".24"/>
      </linearGradient>
      <linearGradient id="welcome-arch-glass" x1="365" y1="113" x2="400" y2="636" gradientUnits="userSpaceOnUse">
        <stop stop-color="#c6f9e7" stop-opacity=".17"/><stop offset=".64" stop-color="#1b6770" stop-opacity=".12"/>
        <stop offset="1" stop-color="#14232c" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="welcome-route-edge" x1="64" y1="580" x2="452" y2="326" gradientUnits="userSpaceOnUse">
        <stop stop-color="#42c0bb" stop-opacity=".3"/><stop offset=".53" stop-color="#9dffe4"/><stop offset="1" stop-color="#ffdfaa"/>
      </linearGradient>
      <radialGradient id="welcome-aura">
        <stop stop-color="#77d4c6" stop-opacity=".31"/><stop offset="1" stop-color="#77d4c6" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="welcome-grid-fade">
        <stop stop-color="white"/><stop offset=".85" stop-color="white" stop-opacity=".45"/><stop offset="1" stop-color="white" stop-opacity="0"/>
      </radialGradient>
      <pattern id="welcome-grid-dot" width="20" height="20" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1" fill="#c6e9dc"/>
      </pattern>
      <mask id="welcome-grid-mask">
        <rect width="760" height="700" fill="url(#welcome-grid-fade)"/>
      </mask>
    </defs>

    <ellipse cx="413" cy="359" rx="322" ry="272" fill="url(#welcome-aura)"/>
    <rect width="760" height="700" fill="url(#welcome-grid-dot)" mask="url(#welcome-grid-mask)" opacity=".27"/>

    <g stroke="url(#welcome-arch-edge)" stroke-width="1.2" class="welcome-arch-depth">
      <path d="M118 571V363C118 222 229 111 369 111S621 222 621 363v208" opacity=".27"/>
      <path d="M143 571V363c0-127 101-228 226-228s226 101 226 228v208" opacity=".4"/>
      <path d="M167 571V363c0-113 90-204 202-204s202 91 202 204v208" opacity=".53"/>
      <path d="M191 571V363c0-100 80-180 178-180s178 80 178 180v208" opacity=".74"/>
      <path d="M216 571V363c0-86 69-155 153-155s153 69 153 155v208" fill="url(#welcome-arch-glass)" opacity=".92"/>
      <path d="M240 571V363c0-73 57-131 129-131s129 58 129 131v208" opacity=".46"/>
      <path d="M263 571V363c0-60 47-108 106-108s106 48 106 108v208" opacity=".3"/>
    </g>
    <path class="welcome-arch-highlight" d="M118 571V363C118 222 229 111 369 111S621 222 621 363v208"
      pathLength="1" stroke="url(#welcome-arch-edge)" stroke-width="2.5" opacity=".84"/>

    <g stroke="#a1d7d4" opacity=".34" stroke-width="1">
      <path d="M108 571H632M75 596h588M47 622h645M16 649h709"/>
      <path d="M142 571 40 671m166-100-75 100m139-100-42 100m107-100-12 100m82-100 20 100m44-100 53 100m10-100 86 100m-22-100 120 100"/>
      <path d="M91 129h26m-13-13v26m539 37h26m-13-13v26M75 515h25m-13-12v25m558 23h28m-14-14v28"/>
      <path d="M67 203v-36h36m553 309h36v-36M67 554v20h20m587-368h20v20" stroke="#e7d6ae"/>
    </g>

    <g>
      <path d="M65 611h145l57-62h103l53-70v-83l52-54" pathLength="1"
        stroke="#61cdb9" stroke-width="7" opacity=".17" stroke-linecap="round" stroke-linejoin="round"/>
      <path class="welcome-route-trace" d="M65 611h145l57-62h103l53-70v-83l52-54" pathLength="1"
        stroke="url(#welcome-route-edge)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <g fill="#b8ffec">
        <circle cx="65" cy="611" r="3.5"/><circle cx="267" cy="549" r="3"/><circle cx="423" cy="479" r="3"/>
      </g>
      <g class="welcome-route-destination">
        <circle cx="475" cy="342" r="25" stroke="#eddbad" opacity=".34"/>
        <circle cx="475" cy="342" r="15" stroke="#eddbad" opacity=".76"/>
        <circle cx="475" cy="342" r="5" fill="#ffedc8"/>
        <path d="M475 309v9m0 48v9m-33-33h9m48 0h9" stroke="#f1ddb0" opacity=".66"/>
      </g>
    </g>
  </svg>`;
}
