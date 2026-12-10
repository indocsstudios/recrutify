import Link from "next/link";
import type { SiteSettings } from "@/types/database";

export function Footer({ settings }: { settings: SiteSettings }) {
  return (
    <footer className="bg-[#0c1a2a] text-white py-11 mt-auto">
      <div className="rc-container">
        <div className="flex flex-col md:flex-row justify-between gap-8 items-start pb-8 border-b border-white/10">
          <div>
            <Link className="brand !text-white" href="/">
              <span className="brandmark">
                {settings.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={settings.logo_url}
                    alt={settings.brand_name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  "r."
                )}
              </span>
              <span>
                {settings.brand_name}
                <small className="!text-[#91a1b5]">{settings.brand_tagline}</small>
              </span>
            </Link>
            <p className="text-xs text-[#a8b6c8] max-w-[330px] mt-3 leading-relaxed">
              Connecting human-verified talent, verified opportunities and business goals.
              Recruitify is a unit of Pooldory.com.
            </p>
          </div>
          <div className="flex flex-wrap gap-5 text-xs text-[#d6e0ec] font-medium">
            <Link href="/#services" className="hover:text-white">Services</Link>
            <Link href="/jobs" className="hover:text-white">Jobs</Link>
            <Link href="/posts" className="hover:text-white">Verified Posts</Link>
            <Link href="/consultant" className="hover:text-white">Job Consultant</Link>
            <Link href="/#contact" className="hover:text-white">Contact</Link>
            <a href="https://pooldory.com" target="_blank" rel="noopener noreferrer" className="hover:text-white">
              Pooldory.com ↗
            </a>
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-4 pt-5 text-[11px] text-[#8494a8]">
          <span>
            © {new Date().getFullYear()} Recruitify · A unit of Pooldory.com. All rights reserved.
          </span>
          <span>100% Human Verified Profiles & Community.</span>
        </div>
      </div>
    </footer>
  );
}
