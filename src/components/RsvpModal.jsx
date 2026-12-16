import { useState } from "react";
import { EVENT_DAYS_RSVP, NAME_ROLES, toTitleCase } from "../weddingConstants";
import ChevronIcon from "./ChevronIcon";
import { STEP } from "../api/party";

const FIELD =
  "font-prata text-[#4a4a4a] bg-white border border-[#691700]/30 rounded-lg px-4 py-2.5 outline-none focus:border-[#691700] transition-colors placeholder:text-[#aaa] w-full";

const Title = ({ children }) => (
  <h3 className="font-prata text-2xl text-[#691700] text-center">{children}</h3>
);

const Text = ({ children }) => (
  <p className="font-prata text-[#5a5a5a] text-sm md:text-base text-center leading-relaxed">
    {children}
  </p>
);

const ErrorText = ({ children }) =>
  children && (
    <p className="font-prata text-[#691700] text-sm text-center">{children}</p>
  );

const PrimaryButton = ({ className = "", ...props }) => (
  <button
    className={`font-prata text-lg text-white bg-[#691700] px-3 py-2 rounded-lg transition-all duration-200 hover:bg-[#4a1000] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${className}`}
    {...props}
  />
);

const SecondaryButton = ({ className = "", ...props }) => (
  <button
    className={`font-prata text-[#691700] border border-[#691700]/30 px-3 py-2 rounded-lg transition-all duration-200 hover:border-[#691700] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    {...props}
  />
);

/** Secondary + primary buttons side by side. */
const ButtonRow = ({
  cancelLabel = "Cancel",
  confirmLabel,
  onCancel,
  onConfirm,
  cancelDisabled,
  confirmDisabled,
}) => (
  <div className="flex gap-3 w-full">
    <SecondaryButton
      onClick={onCancel}
      disabled={cancelDisabled}
      className="flex-1"
    >
      {cancelLabel}
    </SecondaryButton>
    <PrimaryButton
      onClick={onConfirm}
      disabled={confirmDisabled}
      className="flex-1"
    >
      {confirmLabel}
    </PrimaryButton>
  </div>
);

const roleOrFirstName = (firstName, lastName) =>
  NAME_ROLES[`${firstName.trim()} ${lastName.trim()}`.toLowerCase()] ??
  toTitleCase(firstName);

const AttendanceToggle = ({ value, onChange }) => (
  <div className="flex gap-2">
    {[
      [true, "Attending"],
      [false, "Can't make it"],
    ].map(([answer, label]) => (
      <button
        key={label}
        onClick={() => onChange(value === answer ? undefined : answer)}
        className={`flex-1 font-prata text-xs px-3 py-2 rounded-lg border transition-all duration-150 cursor-pointer ${
          value === answer
            ? "bg-[#691700]/85 text-white border-[#691700]/85"
            : "bg-white text-[#4a4a4a] border-[#691700]/30 hover:border-[#691700]"
        }`}
      >
        {label}
      </button>
    ))}
  </div>
);

const ModalStep1 = ({ rsvp }) => {
  const { firstName, lastName, lookup } = rsvp;
  const onEnter = (e) => e.key === "Enter" && lookup();
  return (
    <>
      <h3 className="font-prata text-2xl text-[#691700]">RSVP</h3>
      <Text>Please enter your name so we can pull up your party!</Text>
      <div className="flex flex-col gap-3 w-full">
        <input
          type="text"
          placeholder="First name"
          value={firstName}
          onChange={(e) => rsvp.setFirstName(e.target.value)}
          onKeyDown={onEnter}
          className={FIELD}
        />
        <input
          type="text"
          placeholder="Last name"
          value={lastName}
          onChange={(e) => rsvp.setLastName(e.target.value)}
          onKeyDown={onEnter}
          className={FIELD}
        />
      </div>
      <ErrorText>{rsvp.error}</ErrorText>
      <ButtonRow
        confirmLabel="Continue"
        onCancel={rsvp.requestClose}
        onConfirm={lookup}
        confirmDisabled={!firstName.trim() || !lastName.trim()}
      />
    </>
  );
};

const ModalStep2 = ({ rsvp }) => {
  const { firstName, lastName, hasDeclinedAll } = rsvp;
  return (
    <>
      <Title>Thank You!</Title>
      <div className="space-y-3">
        <Text>
          Hi {roleOrFirstName(firstName, lastName)}! We already have your RSVP
          on file.
        </Text>
        <Text>
          {hasDeclinedAll
            ? "We're sorry you can't make it. If anything has changed, you can modify your response below."
            : "You can modify your response below if anything has changed."}
        </Text>
      </div>
      <div className="flex flex-col gap-3 w-full">
        <PrimaryButton
          onClick={() =>
            rsvp.setStep(hasDeclinedAll ? STEP.ATTENDING : STEP.EVENTS)
          }
          className="w-2/3 self-center"
        >
          Modify RSVP
        </PrimaryButton>
        <button
          onClick={rsvp.requestClose}
          className="w-full font-prata text-sm text-[#888] px-3 py-1 cursor-pointer hover:text-[#691700] transition-colors"
        >
          Close
        </button>
      </div>
    </>
  );
};

const ModalDraftResume = ({ rsvp }) => (
  <>
    <Title>Welcome Back!</Title>
    <div className="space-y-3">
      <Text>
        Hi {roleOrFirstName(rsvp.firstName, rsvp.lastName)}! We see that you
        have a draft RSVP saved.
      </Text>
      <Text>Press continue to proceed from where you left off!</Text>
    </div>
    <ButtonRow
      confirmLabel="Continue"
      onCancel={rsvp.requestClose}
      onConfirm={rsvp.resumeDraft}
    />
  </>
);

const ModalAttending = ({ rsvp }) => (
  <>
    <Title>RSVP</Title>
    <Text>Will you be attending the wedding?</Text>
    <ErrorText>{rsvp.error}</ErrorText>
    <ButtonRow
      cancelLabel="No"
      confirmLabel="Yes"
      onCancel={rsvp.decline}
      onConfirm={() => rsvp.setStep(STEP.EVENTS)}
      cancelDisabled={rsvp.submitting}
      confirmDisabled={rsvp.submitting}
    />
    <button
      onClick={rsvp.requestClose}
      className="font-prata text-base text-[#5a5a5a] px-3 py-1 cursor-pointer hover:text-[#691700] transition-colors"
    >
      Cancel
    </button>
  </>
);

const FinalScreen = ({ title, lines, onClose }) => (
  <>
    <Title>{title}</Title>
    <div className="space-y-4">
      {lines.map((line) => (
        <Text key={line}>{line}</Text>
      ))}
    </div>
    <PrimaryButton onClick={onClose} className="w-1/2">
      Close
    </PrimaryButton>
  </>
);

const ModalDeclined = ({ rsvp }) => (
  <FinalScreen
    title="We'll Miss You!"
    lines={[
      "Sorry to hear that you can't make it!",
      "If anything does change, you can come back in the future and modify your RSVP.",
      "Thanks!",
    ]}
    onClose={rsvp.requestClose}
  />
);

const ModalConfirmation = ({ rsvp }) => (
  <FinalScreen
    title="Thank You!"
    lines={[
      "Your RSVP has been received.",
      "You can come back and modify it if needed, we can't wait to celebrate with you!",
    ]}
    onClose={rsvp.requestClose}
  />
);

const PencilIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="text-[#691700]/50 flex-shrink-0"
  >
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);

/** One party member: name, per-event answers and dietary notes. */
const MemberSection = ({ member, index, rsvp }) => {
  // Days start expanded, so we only track the collapsed ones.
  const [closedDays, setClosedDays] = useState(new Set());
  const toggleDay = (dayIdx) =>
    setClosedDays((prev) => {
      const next = new Set(prev);
      if (!next.delete(dayIdx)) next.add(dayIdx);
      return next;
    });
  const role = NAME_ROLES[member.name.toLowerCase()];

  return (
    <div className="flex flex-col gap-4">
      <div className="border-b border-[#691700]/20 pb-2">
        {index > 0 ? (
          <div className="flex items-center gap-2">
            <PencilIcon />
            <input
              type="text"
              placeholder={`Guest ${index + 1} Full Name`}
              value={toTitleCase(member.name)}
              onChange={(e) => rsvp.setName(index, e.target.value)}
              className="font-prata text-lg text-[#1a1a1a] bg-transparent border-none outline-none w-full placeholder:text-[#aaa]"
            />
          </div>
        ) : (
          <h4 className="font-prata text-lg text-[#1a1a1a]">
            {toTitleCase(member.name) || `Guest ${index + 1}`}
          </h4>
        )}
        {role && (
          <span className="font-prata text-xs text-[#691700]">{role}</span>
        )}
      </div>

      <div className="flex flex-col gap-2">
        {EVENT_DAYS_RSVP.map((day, dayIdx) => {
          const open = !closedDays.has(dayIdx);
          return (
            <div
              key={dayIdx}
              className="rounded-lg border border-[#691700]/15 overflow-hidden"
            >
              <button
                onClick={() => toggleDay(dayIdx)}
                className="w-full flex items-center justify-between px-4 py-3 bg-[#691700]/5 hover:bg-[#691700]/10 transition-colors cursor-pointer"
              >
                <span className="font-prata text-sm text-[#691700]">
                  {day.label}
                </span>
                <ChevronIcon open={open} size={13} />
              </button>
              {open && (
                <div className="flex flex-col gap-3 px-4 py-3">
                  {day.events.map((event) => (
                    <div key={event.key} className="flex flex-col gap-1.5">
                      <span className="font-prata text-sm text-[#1a1a1a]">
                        {event.label}
                      </span>
                      <AttendanceToggle
                        value={member.events[event.key]}
                        onChange={(val) => rsvp.setEvent(index, event.key, val)}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="font-prata text-sm text-[#1a1a1a]">
          Dietary Restrictions
        </label>
        <textarea
          rows={2}
          placeholder="Please list any dietary restrictions or allergies (leave blank if none)"
          value={member.dietary}
          onChange={(e) => rsvp.setDietary(index, e.target.value)}
          className={`${FIELD} text-base md:text-sm resize-none`}
        />
      </div>
    </div>
  );
};

const AddGuest = ({ rsvp }) =>
  rsvp.canAddGuest ? (
    <button
      type="button"
      onClick={rsvp.addGuest}
      className="inline-flex items-center gap-1.5 font-prata text-sm text-[#691700] bg-[#691700]/10 border border-[#691700] px-3 py-1.5 rounded-full transition-all duration-200 hover:bg-[#691700] hover:text-white cursor-pointer"
    >
      <span className="text-base leading-none">+</span>
      Add guest
    </button>
  ) : (
    <p className="font-prata text-[#691700] text-sm text-center max-w-md mx-auto bg-[#691700]/10 border border-[#691700]/30 rounded-lg px-4 py-2">
      Only 2 guests can be added here. If you need to RSVP for more, please
      reach out to us directly!
    </p>
  );

const ModalStep3 = ({ rsvp }) => (
  <>
    <Title>Party RSVP</Title>
    <Text>Let us know who from your party will be attending each event!</Text>
    <div className="flex flex-col gap-10 w-full">
      {rsvp.members.map((member, i) => (
        <MemberSection key={i} member={member} index={i} rsvp={rsvp} />
      ))}
    </div>
    {rsvp.isUnlisted && <AddGuest rsvp={rsvp} />}
    <ErrorText>{rsvp.error}</ErrorText>
    <ButtonRow
      confirmLabel={rsvp.submitting ? "Submitting…" : "Submit RSVP"}
      onCancel={rsvp.requestClose}
      onConfirm={rsvp.submit}
      confirmDisabled={rsvp.submitting}
    />
  </>
);

const CloseIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const CloseConfirm = ({ rsvp }) => (
  <div className="fixed inset-0 bg-black/40 z-[60] flex items-center justify-center px-4">
    <div className="bg-[#faf0e6] rounded-xl px-8 py-8 w-full max-w-sm flex flex-col items-center gap-5 shadow-xl">
      <p className="font-prata text-lg text-[#1a1a1a] text-center leading-relaxed">
        Are you sure you'd like to close?
      </p>
      <p className="font-prata text-sm text-[#5a5a5a] text-center -mt-2">
        Your progress will be saved!
      </p>
      <ButtonRow
        cancelLabel="No, stay"
        confirmLabel="Yes, close"
        onCancel={rsvp.cancelClose}
        onConfirm={() => rsvp.confirmClose(true)}
      />
    </div>
  </div>
);

const Step = ({ rsvp }) => {
  const { step, isDraft } = rsvp;
  if (step === STEP.NAME) return <ModalStep1 rsvp={rsvp} />;
  if (step === STEP.ON_FILE)
    return isDraft ? (
      <ModalDraftResume rsvp={rsvp} />
    ) : (
      <ModalStep2 rsvp={rsvp} />
    );
  if (step === STEP.ATTENDING) return <ModalAttending rsvp={rsvp} />;
  if (step === STEP.DECLINED) return <ModalDeclined rsvp={rsvp} />;
  if (step === STEP.EVENTS) return <ModalStep3 rsvp={rsvp} />;
  return <ModalConfirmation rsvp={rsvp} />;
};

/** The RSVP overlay; renders nothing until `rsvp.open`. */
export const RsvpDialog = ({ rsvp }) => (
  <>
    {rsvp.confirmingClose && <CloseConfirm rsvp={rsvp} />}
    {rsvp.open && (
      <div
        className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center px-3 sm:px-4 py-4 sm:py-8"
        onClick={rsvp.closeNow}
      >
        <div
          className="relative bg-[#faf0e6] rounded-xl px-5 sm:px-6 md:px-8 pt-12 pb-6 sm:pb-8 w-full max-w-xl flex flex-col items-center gap-4 sm:gap-5 shadow-xl max-h-[90vh] max-h-[90dvh] overflow-y-auto animate-fade-in md:py-12"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={rsvp.closeNow}
            className="absolute top-4 right-4 text-[#691700]/60 hover:text-[#691700] hover:bg-[#691700]/10 transition-colors cursor-pointer border border-[#691700]/40 hover:border-[#691700] rounded-md p-1"
            aria-label="Close"
          >
            <CloseIcon />
          </button>
          <Step rsvp={rsvp} />
        </div>
      </div>
    )}
  </>
);
