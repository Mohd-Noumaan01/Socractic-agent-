export function Icon({ name, size = 20, ...props }) {
  const paths = {
    plus: 'M12 5v14M5 12h14',
    chat: 'M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z',
    grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    book: 'M12 5v16M3 3h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5v16h-5a4 4 0 0 0-4 2 4 4 0 0 0-4-2H3z',
    code: 'm8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18',
    history: 'M3 11a9 9 0 1 1 2.6 7M3 4v7h7m2-4v5l3 2',
    settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM9 3l-1 3-3 1-2 3 2 2-1 3 3 2 1 3h4l1-3 3-1 3 1 2-3-2-2 1-3-3-2-1-3h-4Z',
    help: 'M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4m.1 3h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
    sliders: 'M4 6h7m4 0h5M4 12h2m4 0h10M4 18h10m4 0h2M11 3v6M6 9v6m8 0v6',
    sparkle: 'm12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z',
    bulb: 'M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0c-1 .7-1 2-1 2H9s0-1.3-1-2Z',
    send: 'm22 2-7 20-4-9-9-4L22 2ZM11 13 22 2',
    check: 'm5 12 4 4L19 6',
    trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
    search: 'M21 21l-5-5m2-6a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
    chevron: 'm6 9 6 6 6-6',
    loop: 'M20 7h-9a6 6 0 1 0 5.2 9M20 3v4h-4M4 17h9a6 6 0 1 0-5.2-9M4 21v-4h4',
    list: 'M9 6h12M9 12h12M9 18h12M3 6h.01M3 12h.01M3 18h.01',
    text: 'M4 4h16M12 4v16M8 20h8',
    function: 'M16 3h-2c-2 0-3 2-3 4l-2 10c0 2-1 4-3 4H4m3-12h10',
    refresh: 'M20 7a8 8 0 1 0 0 10M20 3v5h-5',
    shield: 'm12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6l9-4Zm-4 10 3 3 5-6',
    close: 'm6 6 12 12M6 18 18 6',
    menu: 'M3 6h18M3 12h18M3 18h18',
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}><path d={paths[name] || paths.chat} /></svg>;
}

export function Orb({ small = false }) {
  return <span className={`orb${small ? ' orb-small' : ''}`} aria-hidden="true"><span /></span>;
}
