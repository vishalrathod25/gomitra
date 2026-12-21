import { Compass, Menu, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';

interface LayoutProps {
  children: ReactNode;
}

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/results', label: 'Routes', end: false },
  { to: '/about', label: 'About', end: false },
  { to: '/feedback', label: 'Feedback', end: false },
];

export function Layout({ children }: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `relative px-1 py-1 text-sm font-medium transition-colors duration-150 ${
      isActive
        ? 'text-[#173F35] after:absolute after:inset-x-0 after:-bottom-[15px] after:h-[2px] after:bg-[#E77B45]'
        : 'text-[#5C6661] hover:text-[#173F35]'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F3EB] text-[#252B28]">
      <header className="sticky top-0 z-30 border-b border-[#DAD6C8] bg-[#F5F3EB]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#173F35] text-white">
              <Compass className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <span className="block font-['Manrope'] text-lg font-extrabold tracking-tight text-[#173F35]">
                GoMitra
              </span>
              <span className="hidden text-[11px] font-medium text-[#5C6661] sm:block">
                Move smarter. Explore Pune.
              </span>
            </div>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={navLinkClass}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/results"
              className="gm-btn-primary inline-flex items-center px-4 py-2 text-xs font-semibold"
            >
              Plan a Trip
            </Link>
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="rounded-lg border border-[#DAD6C8] bg-white p-2 text-[#252B28] hover:bg-[#EEF3EE] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-[#DAD6C8] bg-white px-4 py-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#D9E5D9] text-[#173F35]'
                        : 'text-[#5C6661] hover:bg-[#F5F3EB] hover:text-[#173F35]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="mt-12 border-t border-[#DAD6C8] bg-[#FFFFFF]">
        <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-[1.5fr_1fr_1fr]">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#173F35] text-white">
                  <Compass className="h-4 w-4" />
                </span>
                <span className="font-['Manrope'] text-base font-extrabold text-[#173F35]">
                  GoMitra
                </span>
              </div>
              <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-[#5C6661]">
                Move smarter. Explore Pune. A multimodal urban commute advisor
                comparing Metro, PMPML buses, autos, cabs, bike taxis, and walking
                with transparent data labels.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#252B28]">
                Navigation
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-[#5C6661]">
                <li>
                  <Link to="/" className="hover:text-[#173F35]">
                    Home
                  </Link>
                </li>
                <li>
                  <Link to="/results" className="hover:text-[#173F35]">
                    Route Planner
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:text-[#173F35]">
                    About &amp; Methodology
                  </Link>
                </li>
                <li>
                  <Link to="/feedback" className="hover:text-[#173F35]">
                    Feedback
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#252B28]">
                Data Transparency
              </h3>
              <p className="mt-3 text-xs leading-relaxed text-[#5C6661]">
                Built for AAVISHKAR 2027 (Pune prototype). Road geometry uses
                OpenStreetMap / OSRM; PMPML stands &amp; route numbers use a static
                community GTFS snapshot; ride-hailing fares are simulated estimates.
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-[#EBE7DA] pt-5 text-xs text-[#5C6661] sm:flex-row sm:items-center">
            <span>GoMitra — Pune Multimodal Commute Companion</span>
            <span>All estimates are explicitly labelled as Scheduled, Estimated, or Simulated.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
