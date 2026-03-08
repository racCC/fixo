import { DemoTicket } from '../types/ticket';

const demos: DemoTicket[] = [
  {
    label: 'WiFi Issue',
    title: 'Laptop cannot connect to office WiFi',
    description:
      "My laptop won't connect to the office WiFi network. It shows 'No Internet Access' even though other devices are working fine. I've tried turning WiFi off and on but nothing helps. This started this morning.",
  },
  {
    label: 'BSOD Crash',
    title: 'Blue screen error — MEMORY_MANAGEMENT',
    description:
      "My computer keeps crashing with a blue screen showing the error 'MEMORY_MANAGEMENT'. It has happened 4 times today and restarts automatically. I'm losing unsaved work every time it crashes.",
  },
  {
    label: 'Password Reset',
    title: 'Forgot Windows login password',
    description:
      "I've forgotten my Windows login password and I'm completely locked out of my computer. I tried the self-service reset portal but the reset email isn't arriving in my inbox or spam folder.",
  },
  {
    label: 'VPN Drops',
    title: 'VPN keeps disconnecting while working from home',
    description:
      "I'm working from home and my Cisco AnyConnect VPN keeps disconnecting every 10–15 minutes. I have a stable internet connection but the VPN drops constantly. I have an important client call in 2 hours.",
  },
  {
    label: 'Slow PC',
    title: 'Computer extremely slow — taking 10 mins to boot',
    description:
      "My computer has been extremely slow for the past 3 days. It takes over 10 minutes to boot, apps like Outlook and Chrome are freezing constantly, and the cursor lags behind my mouse movements.",
  },
];

const icons: Record<string, string> = {
  'WiFi Issue': 'M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.14 0M1.394 9.393c5.857-5.858 15.355-5.858 21.213 0',
  'BSOD Crash': 'M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
  'Password Reset': 'M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z',
  'VPN Drops': 'M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9',
  'Slow PC': 'M13 10V3L4 14h7v7l9-11h-7z',
};

interface DemoButtonsProps {
  onSelect: (ticket: DemoTicket) => void;
}

export default function DemoButtons({ onSelect }: DemoButtonsProps) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {demos.map((demo) => (
        <button
          key={demo.label}
          onClick={() => onSelect(demo)}
          className="group inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium
            bg-white/5 border border-white/10 text-slate-400
            hover:border-violet-500/40 hover:text-violet-300 hover:bg-violet-500/10
            active:scale-[0.97]
            transition-all duration-200"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-3.5 w-3.5 text-slate-600 group-hover:text-violet-400 transition-colors"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d={icons[demo.label] ?? 'M13 10V3L4 14h7v7l9-11h-7z'} />
          </svg>
          {demo.label}
        </button>
      ))}
    </div>
  );
}
