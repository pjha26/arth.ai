import styles from "@/app/landing.module.css";

export function RivermereIllustration() {
  return (
    <svg className={styles.river} aria-hidden="true" viewBox="0 0 720 224" preserveAspectRatio="xMidYMid slice">
      <defs>
        <pattern id="windows" width="15" height="20" patternUnits="userSpaceOnUse">
          <path fill="currentColor" d="M0 0h8v13H0z" />
          <path stroke="var(--ui-sheet)" d="M4 0v13M0 5h8" />
        </pattern>
        <pattern id="shade" width="5" height="5" patternUnits="userSpaceOnUse">
          <path stroke="currentColor" strokeWidth="1.5" d="m0 5 5-5" />
        </pattern>
        <g id="poplar">
          <path d="M0 0v-52C-12-28-10-12 0-11C11-13 9-32 0-52" fill="currentColor" stroke="currentColor" />
          <path stroke="var(--ui-sheet)" d="M0-11v-28m0 17-4-4m4-5 2-2" />
        </g>
        <g id="mill" stroke="currentColor" strokeLinejoin="round">
          <path fill="var(--ui-sheet)" d="M0 0v-59l60-27v27l60-27v27l60-27V0z" />
          <path fill="url(#shade)" d="m2-56 56-26v26zm60 0 56-26v26zm60 0 56-26v26z" />
          <path fill="url(#windows)" stroke="none" d="M0-42h172v38H0z" />
          <path d="M0-50h180M0-25h180M54-50V0m60 0v-50m60 0V0" strokeWidth="3" />
        </g>
      </defs>
      <rect width="720" height="224" fill="var(--ui-selected)" />
      <circle cx="360" cy="88" r="62" fill="var(--ui-sheet)" />
      <g fill="none" stroke="currentColor" strokeLinecap="round">
        <path opacity=".55" d="M10 16h154m-74 5h121m-63 5h32m37 49h88m-50 5h36m149-48h101m-73 5h42m126 36h84M20 55h85" />
        <path strokeWidth="2" d="M277 38q7-2 13 4q3-7 13-8m2 19q6-1 9 3q3-5 10-6m72 15q7-2 12 4q4-7 13-7" />
      </g>
      <path fill="currentColor" opacity=".19" d="M0 127 70 89l51 25 100-39 95 45 85-24 80-46 101 51 89-40 49 19v100H0z" />
      <path fill="currentColor" opacity=".36" d="M0 114h183v18h45v-25h16v32h15v-23h33v12h18v-6h31v15h38v-24h26v15h10v-29h14v18h31v-16h25v27h36v-17h200v72H0z" />
      <g stroke="currentColor" fill="var(--ui-sheet)" strokeWidth="2">
        <path d="m31 142 6-110h15l5 110m15 0 4-91h13l6 91" />
        <path fill="currentColor" d="M34 32h21v5H34zM73 51h18v5H73z" />
        <path d="M140 160V66l37-21 38 21v94z" />
        <path fill="url(#windows)" stroke="none" d="M147 76h60v80h-60z" />
        <path d="M138 66h80M145 72h68" />
        <path fill="url(#shade)" d="M215 66h23v94h-23z" />
        <path d="M485 166V52h49v114m-49-98 49 53h-49l49-53m-49 53 49 45m0-45-49 45" />
        <path d="M479 28h61v31l-31 13-30-13z" />
        <path fill="url(#shade)" d="M513 28h27v31l-27 11z" />
        <path fill="currentColor" d="m475 28 34-16 35 16zM477 57h65v4h-65z" />
        <path d="M509 12V5m-30 32h61m-61 11h61" />
      </g>
      <use href="#mill" x="-25" y="163" />
      <use href="#mill" transform="translate(743 163) scale(-1.06 1.08)" />
      <g fill="currentColor">
        <path d="M0 158h269v13h-8v5H0zm476 0h244v20H485v-7h-9z" />
        <path fillRule="evenodd" d="M232 148h267v27H232zm12 27a35 20 0 0 1 70 0zm80 0a40 22 0 0 1 80 0zm90 0a35 20 0 0 1 70 0z" />
      </g>
      <path stroke="currentColor" strokeWidth="2" d="M240 142h260m-251 0v8m32 0v-8m32 0v8m32 0v-8m32 0v8m32 0v-8m32 0v8m32 0v-8" />
      {[194, 213, 234, 254, 465, 483, 538, 563, 584, 604].map(x => <use key={x} href="#poplar" x={x} y="161" />)}
      <path fill="var(--ui-sheet)" d="M0 179h720v45H0z" />
      <path fill="url(#shade)" opacity=".58" d="M0 179h248l-75 10 44 5-127 6 43 7L0 219zm720 0H495l90 8-65 6 140 11-68 3 128 14z" />
      <path fill="none" stroke="currentColor" d="M0 179h720m-690 5h130m82 5h62m109-3h92m-209 12h90m-72 7h22m186 0h51m-393 9h64m164 0h40m-20 5h19m-91-37h37" />
    </svg>
  );
}
