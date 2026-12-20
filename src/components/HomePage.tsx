import { ArrowRight } from 'lucide-react';
import { getCamps, getPublicStats } from '../lib/store';
import { HERO_IMAGE } from '../lib/format';
import { CampImage } from './CampImage';
import { CampCard } from './CampCard';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const stats = getPublicStats();
  const camps = getCamps().slice(0, 4);

  const statItems = [
    { label: 'Active & Completed Camps', value: stats.camps_count },
    { label: 'Patients Registered', value: stats.people_served },
    { label: 'Verified Doctors & Organizers', value: stats.volunteers },
    { label: 'Cities Reached', value: stats.cities_count },
  ];

  const steps = [
    {
      num: '01.',
      title: 'Find a nearby camp',
      body: 'Filter upcoming general, eye, dental, and wellness camps by city, date, and open appointment capacity.',
    },
    {
      num: '02.',
      title: 'Reserve a digital token',
      body: 'Sign in as a patient to book a slot in one click and receive a printable appointment token code.',
    },
    {
      num: '03.',
      title: 'Receive care & records',
      body: 'Assigned doctors log symptoms, diagnosis, and prescriptions directly to your history, then you can rate your visit.',
    },
  ];

  return (
    <div className="bg-[#F7F9F8]">
      {/* Hero Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center">
            <h1
              className="font-display font-bold tracking-tight text-[#10231F] leading-[1.1] mb-5"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
            >
              Free community health camps, organized clearly.
            </h1>
            <p className="text-base text-[#52645F] leading-relaxed max-w-lg mb-8">
              Discover verified medical camps across local communities, book an instant digital token, and keep consultation notes and prescriptions in one place.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('/camps')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Browse Health Camps
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/register')}
                className="px-4 py-3 text-sm font-medium text-[#10231F] hover:text-[#0F766E] underline underline-offset-4 decoration-[#DDE5E2] hover:decoration-[#0F766E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Create an Account
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative h-full min-h-[260px] sm:min-h-[340px] lg:min-h-[420px] rounded-2xl overflow-hidden bg-[#E7F0EE] border border-[#DDE5E2]">
              <CampImage
                src={HERO_IMAGE}
                alt="Doctors consulting families at an outdoor community health camp"
                fallbackLabel="Community Health Camp"
                className="w-full h-full object-cover lg:h-full"
              />
            </div>
          </div>
        </div>

        {/* Full-width 4-column impact metrics row */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border-t border-b border-[#DDE5E2] bg-white rounded-xl overflow-hidden">
          {statItems.map((item, idx) => (
            <div
              key={item.label}
              className={`px-6 py-6 ${
                idx > 0 ? 'border-t lg:border-t-0 lg:border-l border-[#EDF2F0]' : ''
              } ${idx === 1 ? 'border-t-0 border-l' : ''}`}
            >
              <p className="font-mono tabular-nums text-3xl font-semibold text-[#10231F] leading-none mb-2">
                {item.value}
              </p>
              <p className="text-xs sm:text-sm text-[#52645F]">{item.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Upcoming Camps */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#10231F]">
              Upcoming health camps
            </h2>
            <p className="text-sm text-[#52645F] mt-1.5">
              Open for free patient registration with instant appointment tokens.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/camps')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F766E] hover:text-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
          >
            View all camps
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {camps.length === 0 ? (
          <div className="bg-white border border-[#DDE5E2] rounded-xl p-10 text-center">
            <p className="text-sm text-[#52645F]">No approved camps are scheduled yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {camps.map((camp) => (
              <CampCard
                key={camp.id}
                camp={camp}
                onSelect={(id) => onNavigate(`/camp/${id}`)}
              />
            ))}
          </div>
        )}
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-t border-[#DDE5E2] bg-white py-14 lg:py-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#10231F]">
              How HealthCamp Connect works
            </h2>
            <p className="text-sm text-[#52645F] mt-2 leading-relaxed">
              One shared workflow connects residents, volunteer physicians, local camp organizers, and program administrators.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 border-t border-[#EDF2F0] pt-10">
            {steps.map((step) => (
              <div key={step.num}>
                <p className="font-mono tabular-nums text-sm font-medium text-[#0F766E] mb-3">
                  {step.num}
                </p>
                <h3 className="font-display text-lg font-semibold text-[#10231F] mb-2">
                  {step.title}
                </h3>
                <p className="text-sm text-[#52645F] leading-relaxed">{step.body}</p>
              </div>
            ))}
          </div>

          {/* Role strip */}
          <div className="mt-14 pt-10 border-t border-[#EDF2F0] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <h3 className="font-display text-xl font-semibold text-[#10231F]">
                Dedicated dashboards for every role
              </h3>
              <p className="text-sm text-[#52645F] mt-1">
                Explore patient tokens, doctor consultation queues, organizer camp management, and admin approvals using built-in sample accounts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#10231F] hover:bg-[#1D3530] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Role Sign In
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
