export const IconInfo = () => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>);
export const IconSound = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 10v4h3l4 3V7L7 10H4z" />
    {on ? <path d="M15 9.5a3.5 3.5 0 0 1 0 5M17.5 7a7 7 0 0 1 0 10" /> : <path d="M16 9l4 6M20 9l-4 6" />}
  </svg>
);
export const IconAnatomy = () => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M5 9c0-3 3-5 7-5s7 2 7 5c0 2-1 3-1 5s1 3 1 4c0 1-3 2-7 2s-7-1-7-2c0-1 1-2 1-4S5 11 5 9z" /><path d="M9 15h6M9 18h6" /></svg>);
export const IconTray = () => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3v13M6 16l-1.5 5h3L6 16z" /><path d="M12 3v11l-1.5 4h3L12 14" /><path d="M18 3v12l-1 5h2l-1-5" /></svg>);
export const IconReplay = () => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>);
export const IconChevron = ({ dir }: { dir: "l" | "r" }) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{dir === "l" ? <path d="M15 5l-7 7 7 7" /> : <path d="M9 5l7 7-7 7" />}</svg>);
export const IconPlay = () => (<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5v14l11-7z" /></svg>);
export const IconPause = () => (<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>);
