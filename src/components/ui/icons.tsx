// Chunky line icons in the same rounded style as the lettering. They take the color of the text around them.

function Icon({ children, className = "h-6 w-6" }: { children: React.ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

const SPEAKER = <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" fill="currentColor" />;

export function SoundOnIcon() {
  return (
    <Icon>
      {SPEAKER}
      <path d="M15.5 9.2a4 4 0 0 1 0 5.6M18.3 6.4a8 8 0 0 1 0 11.2" />
    </Icon>
  );
}

export function SoundOffIcon() {
  return (
    <Icon>
      {SPEAKER}
      <path d="m16 9.5 5 5m0-5-5 5" />
    </Icon>
  );
}

/** The arrow goes out the way the page reads. */
export function LeaveIcon() {
  return (
    <Icon className="h-6 w-6 rtl:-scale-x-100">
      <path d="M13 4H6a1.5 1.5 0 0 0-1.5 1.5v13A1.5 1.5 0 0 0 6 20h7M10.5 12H20m-3.5-3.8L20.3 12l-3.8 3.8" />
    </Icon>
  );
}

export function CloseIcon() {
  return (
    <Icon>
      <path d="m6 6 12 12M18 6 6 18" />
    </Icon>
  );
}

export function ShareIcon() {
  return (
    <Icon className="h-[1.2em] w-[1.2em]">
      <path d="M12 14.5V3.5M7.800 7.500 12 3.300l4.200 4.200M7 11H5.500v9.500h13V11H17" />
    </Icon>
  );
}

export function CopyIcon() {
  return (
    <Icon className="h-[1.2em] w-[1.2em]">
      <path d="M9 9h11v11H9zM5.500 15H4V4h11v1.500" />
    </Icon>
  );
}

export function WhatsAppIcon() {
  return (
    <Icon className="h-[1.3em] w-[1.3em]">
      <path d="M4 20.200 5.300 16A8.600 8.600 0 1 1 8.400 19Z" />
      <path d="M9.200 8.300c-.4 3.400 2.900 6.900 6.300 6.600l.5-1.700-2-1-1 .9a5 5 0 0 1-2.100-2.200l.9-1-1-1.900Z" fill="currentColor" strokeWidth={1} />
    </Icon>
  );
}

export function TelegramIcon() {
  return (
    <Icon className="h-[1.2em] w-[1.2em]">
      <path d="M3.500 11.500 20.500 4.500 17.500 19.500 11 15Zm7.500 3.500 9-10" />
    </Icon>
  );
}

export function CheckIcon() {
  return (
    <Icon className="h-[1.1em] w-[1.1em]">
      <path d="m4.5 12.5 5 5 10-11" strokeWidth={4} />
    </Icon>
  );
}

export function HangerIcon() {
  return (
    <Icon className="h-9 w-9">
      <path d="M9.5 6.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8L3.5 16.2c-1.3.9-.7 2.8.9 2.8h15.2c1.6 0 2.2-1.9.9-2.8L12 10.5" />
    </Icon>
  );
}
