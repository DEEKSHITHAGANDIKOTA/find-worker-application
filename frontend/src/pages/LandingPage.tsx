import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  IndianRupee,
  KeyRound,
  MapPin,
  Search,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { TRADES } from '../i18n/translations';
import { getTradeIcon } from '../components/TradeBadge';

interface TradeSlide {
  trade: string;
  title: string;
  subtitle: string;
  wage: string;
  image: string;
  skills: string[];
}

const TRADE_SLIDES: TradeSlide[] = [
  {
    trade: 'Electrician',
    title: 'Electrical, MCB Panels & 3-Phase Wiring',
    subtitle: 'Verified residential & commercial electricians ready with multimeters & toolkits.',
    wage: '₹850 – ₹1,000 / day',
    image: '/images/hero-workers.jpg',
    skills: ['DB Panel', '3-Phase Wiring', 'Inverter Setup'],
  },
  {
    trade: 'Plumber',
    title: 'Plumbing, CPVC Piping & Floor Tiling',
    subtitle: 'Skilled plumbers & senior masons for bathrooms, waterproofing, and vitrified tiles.',
    wage: '₹800 – ₹1,050 / day',
    image: '/images/work-plumber-mason.jpg',
    skills: ['CPVC Fitting', 'Leak Repair', 'Waterproofing'],
  },
  {
    trade: 'Carpenter',
    title: 'Carpentry, Modular Kitchens & Painting',
    subtitle: 'Precision woodwork, wardrobe hinges, putty leveling, and smooth interior painting.',
    wage: '₹750 – ₹950 / day',
    image: '/images/work-carpenter-painter.jpg',
    skills: ['Modular Kitchen', 'Plywood', 'Putty & Paint'],
  },
  {
    trade: 'Welder',
    title: 'Arc Welding, MS Fabrication & Logistics',
    subtitle: 'Certified fabricators, warehouse helpers, and city LCV delivery drivers on demand.',
    wage: '₹650 – ₹1,000 / day',
    image: '/images/work-welder-logistics.jpg',
    skills: ['Arc Welding', 'Gate Fabrication', 'Warehouse Loading'],
  },
];

export const LandingPage: React.FC = () => {
  const { login, user, showToast } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();

  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % TRADE_SLIDES.length);
    }, 4500);
    return () => clearInterval(id);
  }, [paused]);

  const prevSlide = () => {
    setPaused(true);
    setActiveSlide((prev) => (prev - 1 + TRADE_SLIDES.length) % TRADE_SLIDES.length);
  };

  const nextSlide = () => {
    setPaused(true);
    setActiveSlide((prev) => (prev + 1) % TRADE_SLIDES.length);
  };

  const handleDemoLogin = async (email: string) => {
    try {
      await login(email, 'Demo@1234');
      showToast('Signed into demo account!');
      navigate('/dashboard');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Demo login failed');
    }
  };

  const slide = TRADE_SLIDES[activeSlide];

  return (
    <div className="min-h-screen bg-[#faf8f5]">
      {/* Webflow Editorial Hero with Left Trade Sidebar + 2-Arrow Showcase Slider */}
      <section className="wf-grid-bg relative overflow-hidden border-b border-stone-200/80 bg-gradient-to-b from-orange-50/70 via-[#faf8f5] to-[#faf8f5]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Hero Copy */}
            <div className="lg:col-span-6">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white px-3.5 py-1.5 text-xs font-bold text-orange-700 shadow-sm">
                <Sparkles className="h-3.5 w-3.5" />
                Hyperlocal Marketplace · EN / తెలుగు / हिंदी
              </div>
              <h1 className="text-3xl font-extrabold leading-[1.08] tracking-tight text-slate-900 sm:text-5xl">
                {t('heroTitle')}
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
                {t('heroSub')}
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  to="/jobs"
                  className="inline-flex items-center gap-2 rounded-full bg-orange-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-orange-600/25 transition hover:bg-orange-700"
                >
                  <Search className="h-4 w-4" />
                  {t('ctaFindWork')}
                </Link>
                <Link
                  to="/workers"
                  className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-slate-50"
                >
                  {t('ctaHireWorkers')}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              {!user && (
                <div className="mt-7 rounded-2xl border border-stone-200 bg-white/90 p-4 shadow-sm">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Instant 1-Click Demo Access (Password: Demo@1234)
                  </span>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      onClick={() => handleDemoLogin('worker@findworker.in')}
                      className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                    >
                      {t('demoWorkerBtn')}
                    </button>
                    <button
                      onClick={() => handleDemoLogin('employer@findworker.in')}
                      className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-800 hover:bg-sky-100"
                    >
                      {t('demoEmployerBtn')}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 2-Arrow Multi-Trade Showcase Carousel */}
            <div className="lg:col-span-6">
              <div className="relative overflow-hidden rounded-[2rem] border border-stone-200 bg-white p-2.5 shadow-2xl">
                <div className="relative h-[340px] overflow-hidden rounded-[1.5rem] sm:h-[410px]">
                  <img
                    src={slide.image}
                    alt={slide.title}
                    className="h-full w-full object-cover transition-all duration-500"
                  />

                  {/* Top Trade Pill + Slide Counter */}
                  <div className="absolute left-4 right-4 top-4 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-extrabold text-slate-900 shadow">
                      {getTradeIcon(slide.trade)}
                      {slide.trade} &amp; More
                    </span>
                    <span className="rounded-full bg-slate-950/75 px-3 py-1 text-[11px] font-bold text-white backdrop-blur">
                      {activeSlide + 1} / {TRADE_SLIDES.length}
                    </span>
                  </div>

                  {/* Left & Right Arrow Buttons */}
                  <button
                    type="button"
                    onClick={prevSlide}
                    aria-label="Previous work type"
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full border border-white/40 bg-slate-950/70 p-2.5 text-white shadow-lg backdrop-blur transition hover:scale-105 hover:bg-orange-600"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={nextSlide}
                    aria-label="Next work type"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full border border-white/40 bg-slate-950/70 p-2.5 text-white shadow-lg backdrop-blur transition hover:scale-105 hover:bg-orange-600"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>

                  {/* Bottom Floating Info Overlay */}
                  <div className="absolute bottom-3 left-3 right-3 rounded-2xl border border-white/20 bg-slate-950/85 p-4 text-white backdrop-blur-md">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold">{slide.title}</p>
                        <p className="mt-0.5 text-[11px] text-slate-300">{slide.subtitle}</p>
                      </div>
                      <span className="shrink-0 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-extrabold text-emerald-300">
                        {slide.wage}
                      </span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {slide.skills.map((s) => (
                          <span
                            key={s}
                            className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-200"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                      <Link
                        to={`/jobs?trade=${encodeURIComponent(slide.trade)}`}
                        className="text-[11px] font-bold text-orange-400 hover:underline"
                      >
                        View {slide.trade} shifts →
                      </Link>
                    </div>
                  </div>
                </div>

                {/* Slide Dots */}
                <div className="mt-2.5 flex items-center justify-center gap-2 pb-1">
                  {TRADE_SLIDES.map((s, idx) => (
                    <button
                      key={s.trade}
                      type="button"
                      onClick={() => {
                        setPaused(true);
                        setActiveSlide(idx);
                      }}
                      className={`h-2 rounded-full transition-all ${
                        idx === activeSlide ? 'w-7 bg-orange-600' : 'w-2 bg-stone-300 hover:bg-stone-400'
                      }`}
                      aria-label={`Show ${s.trade}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trade Bento Grid */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="rounded-full bg-orange-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-orange-800">
              ALL WORK CATEGORIES
            </span>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Browse Shifts by Trade Category
            </h2>
          </div>
          <Link to="/jobs" className="text-sm font-bold text-orange-600 hover:underline">
            Explore all open shifts →
          </Link>
        </div>

        <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
          {TRADES.map((trade) => (
            <Link
              key={trade}
              to={`/jobs?trade=${encodeURIComponent(trade)}`}
              className="wf-card flex flex-col items-center justify-center gap-2.5 p-5 text-center hover:border-orange-300"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50">
                {getTradeIcon(trade)}
              </div>
              <span className="text-xs font-bold text-slate-800">{trade}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* 4-Step Workflow */}
      <section className="border-t border-stone-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Built for Trust From Search to Payout
            </h2>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-4">
            {[
              {
                icon: <MapPin className="h-5 w-5 text-orange-600" />,
                title: '1. Hyperlocal Match',
                desc: 'Filter jobs or workers by trade, daily wage, and km radius in sub-millisecond cache.',
              },
              {
                icon: <CheckCircle2 className="h-5 w-5 text-indigo-600" />,
                title: '2. Atomic Hiring',
                desc: 'PostgreSQL row-level locking prevents slot overbooking and pushes Socket.IO alerts.',
              },
              {
                icon: <KeyRound className="h-5 w-5 text-purple-600" />,
                title: '3. 4-Digit OTP Check-In',
                desc: 'Workers verify the 4-digit shift PIN on arrival for tamper-proof attendance.',
              },
              {
                icon: <IndianRupee className="h-5 w-5 text-emerald-600" />,
                title: '4. Wage Ledger & Review',
                desc: 'Days worked + bonus auto-logged with UPI payout references and mutual ratings.',
              },
            ].map((step) => (
              <div
                key={step.title}
                className="rounded-3xl border border-stone-200 bg-[#faf8f5] p-6"
              >
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-2xl bg-white shadow-sm">
                  {step.icon}
                </div>
                <h3 className="text-sm font-bold text-slate-900">{step.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
