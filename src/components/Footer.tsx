interface FooterProps {
  onNavigate: (path: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="no-print border-t border-[#DDE5E2] bg-white mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <p className="font-display text-base font-bold text-[#10231F]">HealthCamp Connect</p>
          <p className="text-xs text-[#52645F] mt-1">
            Coordinating free community health camps, appointment tokens, and patient records. Data is saved locally in your browser.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-sm text-[#52645F]">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="hover:text-[#10231F] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/camps')}
            className="hover:text-[#10231F] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Browse Camps
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/register')}
            className="hover:text-[#10231F] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Register
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="hover:text-[#10231F] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign In
          </button>
        </div>
      </div>
    </footer>
  );
}
