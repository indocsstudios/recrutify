import { getSiteSettings } from "@/lib/settings";
import { MessageCircle, PhoneCall, CheckCircle2, ArrowUpRight } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ConsultantPage() {
  const settings = await getSiteSettings();
  const cleanPhone = settings.consultant_whatsapp.replace(/[^0-9]/g, "");
  const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
    settings.consultant_message
  )}`;

  return (
    <div className="bg-[#f5f7fb] min-h-[75vh] py-16">
      <div className="rc-container max-w-3xl">
        <div className="bg-white border border-slate-200 rounded-3xl p-8 md:p-12 shadow-sm text-center">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 grid place-items-center mx-auto mb-5">
            <MessageCircle className="w-8 h-8" />
          </div>

          <span className="eyebrow mb-3">1-on-1 Career Support</span>
          <h1 className="text-3xl md:text-4xl font-extrabold text-[var(--navy)]">
            Need a Personal Job Consultant?
          </h1>
          <p className="text-sm text-slate-600 max-w-xl mx-auto mt-3 leading-relaxed">
            Connect directly with our Recruitify talent consultant on WhatsApp for resume
            guidance, interview preparation, profile verification help, or tailored job
            matching.
          </p>

          <div className="my-8 p-5 rounded-2xl bg-[#f7f9fd] border border-slate-200 inline-flex flex-col sm:flex-row items-center gap-4">
            <div className="flex items-center gap-2.5 text-[var(--navy)] font-extrabold text-lg">
              <PhoneCall className="w-5 h-5 text-emerald-600" />
              <span>+{cleanPhone}</span>
            </div>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm px-6 py-3 rounded-xl shadow-md transition-all"
            >
              <MessageCircle className="w-4 h-4" />
              Connect on WhatsApp
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 text-left mt-4 pt-6 border-t border-slate-100">
            {[
              "Direct WhatsApp chat with our recruitment team",
              "Resume & profile review tips to get Blue-Tick verified faster",
              "Guidance on FMCG, IT, Aviation, Startups & Corporate roles",
            ].map((item) => (
              <div key={item} className="flex items-start gap-2 text-xs text-slate-600">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
