import Confetti from "react-confetti";
import { useWindowSize } from "react-use";
import { useState, useEffect } from "react";
import saveTheDateBack from "../assets/saveTheDateBack.png";
import dressCode from "../assets/dress-code.webp";
import EventCard from "./EventCard";
import ChevronIcon from "./ChevronIcon";
import { RsvpDialog } from "./RsvpModal";
import { useRsvpFlow } from "../hooks/useRsvpFlow";
import { EVENT_DAYS, HOTEL_URL } from "../weddingConstants";
import "../App.css";

const CTA =
  "mt-4 inline-block font-prata text-base text-white bg-[#691700] px-6 py-2 rounded-lg transition-all duration-200 hover:bg-[#4a1000] hover:-translate-y-0.5 cursor-pointer";

const Divider = ({ large = false }) => {
  const line = `h-px bg-[#691700] ${large ? "w-12 md:w-16" : "w-8 md:w-12"}`;
  return (
    <div className="flex items-center justify-center gap-2 md:gap-3">
      <span className={line} />
      <span
        className={`text-[#991D00] ${large ? "text-2xl md:text-3xl" : "text-sm md:text-base"}`}
      >
        {large ? "♥" : "✦"}
      </span>
      <span className={line} />
    </div>
  );
};

const SectionHeading = ({ children }) => (
  <>
    <h2 className="font-prata text-3xl md:text-4xl text-[#4a4a4a] text-center mb-2">
      {children}
    </h2>
    <Divider />
  </>
);

const InfoCard = ({ title, children, action }) => (
  <div className="bg-[#f5f2ee]/80 border border-[#691700]/30 rounded-xl px-6 py-7 flex-1">
    <h2 className="font-prata text-2xl md:text-3xl text-[#4a4a4a] mb-2">
      {title}
    </h2>
    <div className="mb-3">
      <Divider />
    </div>
    <p className="font-prata text-[#5a5a5a] text-sm md:text-base lg:text-lg leading-relaxed">
      {children}
    </p>
    {action}
  </div>
);

const WeddingLogistics = () => {
  const { width, height } = useWindowSize();
  const rsvp = useRsvpFlow();
  const [confettiOpacity, setConfettiOpacity] = useState(1);
  const [showConfetti, setShowConfetti] = useState(true);
  const [openDays, setOpenDays] = useState(new Set());

  useEffect(() => {
    const fade = setTimeout(() => setConfettiOpacity(0), 3000);
    const remove = setTimeout(() => setShowConfetti(false), 5000);
    return () => {
      clearTimeout(fade);
      clearTimeout(remove);
    };
  }, []);

  const toggleDay = (key) =>
    setOpenDays((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  return (
    <div className="min-h-full bg-[#faf0e6] py-14 px-4">
      {showConfetti && (
        <Confetti
          width={width}
          height={height}
          frameRate={60}
          style={{
            transition: "opacity 2s ease-out",
            opacity: confettiOpacity,
          }}
        />
      )}

      <RsvpDialog rsvp={rsvp} />

      <div className="text-center mb-4">
        <h1 className="font-prata text-5xl md:text-6xl text-[#4a4a4a] mb-4">
          Wedding Logistics
        </h1>
        <Divider large />
      </div>

      <div className="flex justify-center px-6 py-8">
        <div className="relative">
          <div className="absolute inset-0 bg-[#691700] rounded-lg transform rotate-3" />
          <img
            src={saveTheDateBack}
            alt="Sahil and Ambika's Engagement"
            className="relative rounded-lg shadow-xl w-80 md:w-96 h-auto object-contain"
          />
        </div>
      </div>

      <section className="max-w-2xl md:max-w-3xl mx-auto px-4 py-6 text-center">
        <div className="flex flex-col md:flex-row gap-6">
          <InfoCard
            title="Hotel Booking"
            action={
              <a
                href={HOTEL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={CTA}
              >
                Hotel Website
              </a>
            }
          >
            Please note that we have secured a heavily discounted room rate for
            our guests from{" "}
            <span className="text-[#691700]">May 31 – June 7, 2027</span>. Per
            venue policy, the hotel booking must be made using the link below.
          </InfoCard>
          <InfoCard
            title="RSVP"
            action={
              <button onClick={rsvp.show} className={CTA}>
                RSVP Form
              </button>
            }
          >
            Please let us know which events your party will attend using the
            RSVP link below. We'll use this to coordinate with the venue. You
            can always come back and update your response!
          </InfoCard>
        </div>
      </section>

      <section className="max-w-2xl md:max-w-3xl mx-auto px-4 py-6 mb-4">
        <div className="mb-6">
          <SectionHeading>Events</SectionHeading>
        </div>
        {EVENT_DAYS.map((day, i) => (
          <div
            key={day.key}
            className={
              i < EVENT_DAYS.length - 1 ? "border-b border-[#691700]/15" : ""
            }
          >
            <button
              onClick={() => toggleDay(day.key)}
              className="w-full flex items-center justify-between py-5 cursor-pointer"
            >
              <div className="flex items-baseline gap-3">
                <span className="font-prata text-xl md:text-2xl text-[#1a1a1a]">
                  {day.label}
                </span>
                <span className="font-prata text-black text-sm">
                  — {day.weekday}
                </span>
              </div>
              <ChevronIcon open={openDays.has(day.key)} />
            </button>
            {openDays.has(day.key) && (
              <div className="flex flex-col gap-6 pb-8">
                {day.events.map((event, j) => (
                  <EventCard key={j} {...event} />
                ))}
              </div>
            )}
          </div>
        ))}
      </section>

      <section className="max-w-2xl md:max-w-3xl mx-auto px-4 py-2 mb-6">
        <SectionHeading>Dress Code</SectionHeading>
        <img
          src={dressCode}
          alt="Event color schemes"
          className="w-full max-w-md mx-auto block rounded-lg mt-4 mb-6 border border-[#691700]/30"
        />
      </section>
    </div>
  );
};

export default WeddingLogistics;
