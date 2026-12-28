export type TriageAction = "apologize" | "verify" | "policy" | "escalate";

export const TRIAGE_LABELS: Record<TriageAction, string> = {
  apologize: "Apologize & Fix",
  verify: "Verify Details",
  policy: "Clarify Policy",
  escalate: "Escalate Now",
};

export interface BlitzTicket {
  readonly id: string;
  readonly customer: string;
  readonly message: string;
  readonly answer: TriageAction;
  readonly tip: string;
}

export const BLITZ_TICKETS: readonly BlitzTicket[] = [
  {
    id: "tb-1",
    customer: "Neha",
    message: "You delivered cold fries and forgot my dip—again!",
    answer: "apologize",
    tip: "Own the mistake immediately and offer a fast replacement or credit.",
  },
  {
    id: "tb-2",
    customer: "Rohan",
    message: "I want to cancel order #4821, can you check if it shipped?",
    answer: "verify",
    tip: "Check the order status and confirm account details before acting.",
  },
  {
    id: "tb-3",
    customer: "Simran",
    message: "Why was my 35-day-old opened headset return rejected?",
    answer: "policy",
    tip: "Explain the 14-day opened-electronics policy clearly and gently.",
  },
  {
    id: "tb-4",
    customer: "Vikram",
    message: "Someone charged my card ₹9,400 three times and I don't even have an account!",
    answer: "escalate",
    tip: "Suspected billing fraud or duplicate unauthorized charges need priority escalation.",
  },
  {
    id: "tb-5",
    customer: "Ananya",
    message: "My parcel says delivered at 2 PM, but nothing is at my door.",
    answer: "verify",
    tip: "Verify the delivery address, photo proof, and courier log first.",
  },
  {
    id: "tb-6",
    customer: "Kabir",
    message: "Your checkout page threw a 500 error right as I paid!",
    answer: "escalate",
    tip: "Live payment/system outages affect multiple users—flag tech/ops immediately.",
  },
  {
    id: "tb-7",
    customer: "Meera",
    message: "The mug arrived cracked in half. My mom's birthday is tomorrow!",
    answer: "apologize",
    tip: "Lead with empathy for the occasion and arrange express replacement.",
  },
  {
    id: "tb-8",
    customer: "Dev",
    message: "Can I stack two promo codes on a clearance bundle?",
    answer: "policy",
    tip: "Clearance items have clear promo-stacking rules—share them politely.",
  },
  {
    id: "tb-9",
    customer: "Pooja",
    message: "I'm switching my registered phone number—can you update my OTP number?",
    answer: "verify",
    tip: "Always complete identity verification before changing security settings.",
  },
  {
    id: "tb-10",
    customer: "Arjun",
    message: "Your driver yelled at our security guard and left the gate open.",
    answer: "escalate",
    tip: "Safety or misconduct complaints must be escalated to Trust & Safety.",
  },
  {
    id: "tb-11",
    customer: "Tara",
    message: "You sent size M instead of size L in my uniform kit.",
    answer: "apologize",
    tip: "Acknowledge the warehouse mix-up and trigger a free pickup + swap.",
  },
  {
    id: "tb-12",
    customer: "Ishaan",
    message: "Do gift cards expire if I don't use the full balance this month?",
    answer: "policy",
    tip: "Reassure with exact balance validity rules so the customer feels confident.",
  },
] as const;

export interface ReplySegment {
  readonly id: string;
  readonly text: string;
  readonly isFlaw: boolean;
}

export interface ReplyFixOption {
  readonly id: string;
  readonly text: string;
  readonly isBest: boolean;
  readonly feedback: string;
}

export interface FixReplyRound {
  readonly id: string;
  readonly customerName: string;
  readonly customerMessage: string;
  readonly segments: readonly ReplySegment[];
  readonly flawReason: string;
  readonly options: readonly ReplyFixOption[];
}

export const FIX_REPLY_ROUNDS: readonly FixReplyRound[] = [
  {
    id: "fr-1",
    customerName: "Riya",
    customerMessage: "My express order is 2 days late and I paid extra for next-day shipping!",
    segments: [
      { id: "s1", text: "Hi Riya, thanks for reaching out.", isFlaw: false },
      {
        id: "s2",
        text: "You should have checked the courier tracking earlier instead of blaming us.",
        isFlaw: true,
      },
      { id: "s3", text: "Let me look into your shipment right away.", isFlaw: false },
    ],
    flawReason: "Never blame the customer for a late delivery—especially when they paid for express shipping.",
    options: [
      {
        id: "o1",
        text: "I'm really sorry for the delay—I'm checking the courier now and refunding your express fee.",
        isBest: true,
        feedback: "Warm ownership plus a concrete make-good (refunding the express fee).",
      },
      {
        id: "o2",
        text: "Courier delays happen during peak season, please wait 48 hours.",
        isBest: false,
        feedback: "Dismisses the extra fee they paid and gives no ownership.",
      },
      {
        id: "o3",
        text: "Per clause 4.2, transit delays are outside our liability.",
        isBest: false,
        feedback: "Cold legal jargon escalates frustration instead of solving the issue.",
      },
    ],
  },
  {
    id: "fr-2",
    customerName: "Siddharth",
    customerMessage: "I entered the wrong flat number on an order I placed 3 minutes ago. Help!",
    segments: [
      { id: "s1", text: "No problem, Siddharth!", isFlaw: false },
      {
        id: "s2",
        text: "Just cancel everything yourself and reorder from scratch—I can't touch addresses.",
        isFlaw: true,
      },
      { id: "s3", text: "Please reply if you still need help.", isFlaw: false },
    ],
    flawReason: "Sending the customer away with a flat 'I can't' when the order is 3 minutes old creates needless friction.",
    options: [
      {
        id: "o1",
        text: "Since you caught it right away, share the right flat number and I'll update it before dispatch.",
        isBest: true,
        feedback: "Proactive, reassuring, and turns a stressful slip into an easy save.",
      },
      {
        id: "o2",
        text: "Our system locks addresses permanently after payment.",
        isBest: false,
        feedback: "Offers zero alternatives or next steps.",
      },
      {
        id: "o3",
        text: "Why didn't you double-check the address on the summary screen?",
        isBest: false,
        feedback: "Scolding the customer makes them defensive.",
      },
    ],
  },
  {
    id: "fr-3",
    customerName: "Nandini",
    customerMessage: "The app charged my wallet, then showed 'Payment Failed'. Where is my money?",
    segments: [
      { id: "s1", text: "Hi Nandini, I understand how worrying that feels.", isFlaw: false },
      { id: "s2", text: "I can see the failed attempt on order #9014.", isFlaw: false },
      {
        id: "s3",
        text: "Wait a month and maybe your bank will figure it out.",
        isFlaw: true,
      },
    ],
    flawReason: "A vague 'wait a month, maybe' destroys trust on a money question. Give exact timelines and proof.",
    options: [
      {
        id: "o1",
        text: "The hold auto-reverses in 3–5 business days, and I'm sending your refund reference ID now.",
        isBest: true,
        feedback: "Gives an exact timeline and a trackable reference ID for peace of mind.",
      },
      {
        id: "o2",
        text: "Ask your bank, it's not with us.",
        isBest: false,
        feedback: "Deflects responsibility without giving a reference number.",
      },
      {
        id: "o3",
        text: "Try placing the order one more time right now.",
        isBest: false,
        feedback: "Risking a second charge before explaining the first will upset them.",
      },
    ],
  },
  {
    id: "fr-4",
    customerName: "Farhan",
    customerMessage: "I'm deaf and prefer text updates—why does your support keep calling me?",
    segments: [
      {
        id: "s1",
        text: "I'm sorry our team missed your preference, Farhan.",
        isFlaw: false,
      },
      {
        id: "s2",
        text: "Phone calls are our standard process, so you'll have to pick up at least once.",
        isFlaw: true,
      },
      { id: "s3", text: "Thanks for letting us know.", isFlaw: false },
    ],
    flawReason: "Forcing a phone call ignores an accessibility request. Always honour text-only support.",
    options: [
      {
        id: "o1",
        text: "I've flagged your ticket as chat/SMS-only and will handle every update right here in text.",
        isBest: true,
        feedback: "Respects accessibility needs immediately and commits to a clear channel.",
      },
      {
        id: "o2",
        text: "Have a family member answer the call for you.",
        isBest: false,
        feedback: "Inappropriate and fails to accommodate the customer directly.",
      },
      {
        id: "o3",
        text: "We only call during 9 AM to 6 PM.",
        isBest: false,
        feedback: "Completely misses the point of the customer's request.",
      },
    ],
  },
] as const;

export interface CalmChoice {
  readonly id: string;
  readonly text: string;
  readonly moodDelta: number;
  readonly customerReaction: string;
  readonly coachTip: string;
}

export interface CalmTurn {
  readonly id: string;
  readonly customerLine: string;
  readonly choices: readonly CalmChoice[];
}

export interface CalmPuzzle {
  readonly id: string;
  readonly title: string;
  readonly callerName: string;
  readonly avatarKey: string;
  readonly startMood: number;
  readonly targetMood: number;
  readonly turns: readonly CalmTurn[];
}

export const CALM_PUZZLES: readonly CalmPuzzle[] = [
  {
    id: "cp-1",
    title: "The Triple-Billed Subscription",
    callerName: "Mr. Kulkarni",
    avatarKey: "buddy-3",
    startMood: 22,
    targetMood: 75,
    turns: [
      {
        id: "t1",
        customerLine:
          "I cancelled my Pro plan last week and you STILL billed me today! Is this a scam?!",
        choices: [
          {
            id: "c1a",
            text: "I completely understand why you're upset—seeing a charge after cancelling is frustrating. Let me check your billing log right now.",
            moodDelta: 26,
            customerReaction:
              "Okay… thank you for taking it seriously. Just tell me why it went through.",
            coachTip: "Validating anger before investigating immediately drops tension.",
          },
          {
            id: "c1b",
            text: "Calm down sir, we are definitely not a scam. Give me your email.",
            moodDelta: -10,
            customerReaction:
              "Don't tell me to calm down when my money is missing!",
            coachTip: "Saying 'calm down' almost always makes an angry caller hotter.",
          },
          {
            id: "c1c",
            text: "Please share your invoice number.",
            moodDelta: 6,
            customerReaction:
              "Here it is: INV-772. Why wasn't it stopped?",
            coachTip: "Polite, but skipping empathy keeps the caller guarded.",
          },
        ],
      },
      {
        id: "t2",
        customerLine:
          "I need that money back for rent tomorrow—how fast can you actually fix this?",
        choices: [
          {
            id: "c2a",
            text: "I see the cancellation didn't sync before renewal—that's on us. I've reversed the full ₹1,499 now and sent your instant receipt.",
            moodDelta: 28,
            customerReaction:
              "Oh, thank goodness. I can see the confirmation email already.",
            coachTip: "Taking clear ownership + giving immediate proof builds big trust.",
          },
          {
            id: "c2b",
            text: "Our refund team reviews requests within 7 to 10 working days.",
            moodDelta: -12,
            customerReaction:
              "7 to 10 days?! I just told you rent is due tomorrow!",
            coachTip: "Ignoring urgency feels robotic when someone has a real deadline.",
          },
          {
            id: "c2c",
            text: "I've submitted a refund ticket and marked it high priority.",
            moodDelta: 10,
            customerReaction:
              "Alright, I hope it clears quickly. Anything else I need to do?",
            coachTip: "Helpful, though giving exact timelines feels even stronger.",
          },
        ],
      },
      {
        id: "t3",
        customerLine:
          "How do I know you won't auto-charge me again next month?",
        choices: [
          {
            id: "c3a",
            text: "I've removed auto-renew and unlinked your saved card, and emailed a written cancellation confirmation for your records.",
            moodDelta: 26,
            customerReaction:
              "That's thorough. Thanks for sorting this out quickly—have a good day!",
            coachTip: "Closing the loop with prevention + written confirmation seals the win.",
          },
          {
            id: "c3b",
            text: "It shouldn't happen again, our system usually updates overnight.",
            moodDelta: 4,
            customerReaction: "Usually doesn't sound very reassuring, honestly.",
            coachTip: "'Shouldn't' and 'usually' leave doubt at the finish line.",
          },
          {
            id: "c3c",
            text: "Just call your bank and block us if it happens.",
            moodDelta: -14,
            customerReaction: "Unbelievable. I shouldn't have to police your billing!",
            coachTip: "Pushing work onto the customer undoes earlier progress.",
          },
        ],
      },
    ],
  },
  {
    id: "cp-2",
    title: "Missing Catering Box",
    callerName: "Ms. Fernandes",
    avatarKey: "buddy-2",
    startMood: 25,
    targetMood: 75,
    turns: [
      {
        id: "t1",
        customerLine:
          "Our team lunch starts in 20 minutes and only half the boxes arrived!",
        choices: [
          {
            id: "c1a",
            text: "I'm so sorry—having half a team waiting right before lunch is stressful. Let me locate the second rider right now.",
            moodDelta: 25,
            customerReaction: "Please hurry, we have 15 people in the conference room.",
            coachTip: "Matching urgency with empathy earns immediate cooperation.",
          },
          {
            id: "c1b",
            text: "Did you count the bags properly? Sometimes boxes are stacked.",
            moodDelta: -12,
            customerReaction: "Yes I can count! Half the order is missing!",
            coachTip: "Doubting the customer wastes precious seconds and fuels anger.",
          },
          {
            id: "c1c",
            text: "Checking your order ID now, one moment.",
            moodDelta: 8,
            customerReaction: "Okay, please be quick.",
            coachTip: "Fast, though a quick apology first softens the tone.",
          },
        ],
      },
      {
        id: "t2",
        customerLine:
          "The rider won't pick up my calls. What's the backup plan?",
        choices: [
          {
            id: "c2a",
            text: "The second bag stayed at the kitchen—I've dispatched a priority express rider (ETA 12 min) and added extra drinks on us.",
            moodDelta: 28,
            customerReaction: "12 minutes works! Thank you for jumping on that.",
            coachTip: "Concrete ETA + proactive goodwill turns a crisis around.",
          },
          {
            id: "c2b",
            text: "I can refund the missing items so you can order somewhere else.",
            moodDelta: -5,
            customerReaction: "Nothing else delivers in 15 minutes for 15 people!",
            coachTip: "A refund alone doesn't feed a room—solve the immediate problem first.",
          },
          {
            id: "c2c",
            text: "I'm calling the kitchen manager to check what happened.",
            moodDelta: 10,
            customerReaction: "Okay, keep me posted.",
            coachTip: "Keep the customer focused on the fix, not internal steps.",
          },
        ],
      },
      {
        id: "t3",
        customerLine:
          "What if the express rider gets delayed at the gate?",
        choices: [
          {
            id: "c3a",
            text: "I've shared your gate code with the rider and texted you the live tracking link—I'll stay on watch until it lands.",
            moodDelta: 26,
            customerReaction: "Got the link! Really appreciate you staying on top of it.",
            coachTip: "Proactive handoff + follow-through leaves the caller genuinely happy.",
          },
          {
            id: "c3b",
            text: "Once it leaves our kitchen, gate entry is up to your reception.",
            moodDelta: -8,
            customerReaction: "Fine, I guess I'll go stand outside myself.",
            coachTip: "Avoid passing the baton when one extra step solves it.",
          },
          {
            id: "c3c",
            text: "The rider should call when outside.",
            moodDelta: 6,
            customerReaction: "Okay, thanks.",
            coachTip: "Okay, but sharing live tracking prevents extra calls.",
          },
        ],
      },
    ],
  },
] as const;

export interface ToneOption {
  readonly id: string;
  readonly label: string;
  readonly reply: string;
  readonly isMatch: boolean;
  readonly explanation: string;
}

export interface ToneRound {
  readonly id: string;
  readonly personaTag: string;
  readonly customerName: string;
  readonly customerMessage: string;
  readonly options: readonly ToneOption[];
}

export const TONE_ROUNDS: readonly ToneRound[] = [
  {
    id: "tm-1",
    personaTag: "Anxious first-time buyer",
    customerName: "Kavya",
    customerMessage:
      "Hi! This is my first big purchase online and I'm nervous—how do I know the warranty is real?",
    options: [
      {
        id: "t1a",
        label: "Reassuring & clear",
        reply:
          "Welcome, Kavya! Totally normal to check—your 1-year official warranty activates automatically on delivery, and I've emailed your certificate link.",
        isMatch: true,
        explanation: "Warm, validates her caution, and gives tangible proof.",
      },
      {
        id: "t1b",
        label: "Blunt & minimal",
        reply: "It's in the box. Read page 2.",
        isMatch: false,
        explanation: "Too abrupt for a nervous first-time buyer.",
      },
      {
        id: "t1c",
        label: "Overly legal",
        reply: "Warranty coverage is governed by standard statutory manufacturer terms.",
        isMatch: false,
        explanation: "Jargon increases anxiety instead of building confidence.",
      },
    ],
  },
  {
    id: "tm-2",
    personaTag: "Busy executive",
    customerName: "Vikram",
    customerMessage:
      "Between meetings—need GST invoice for order #5510 ASAP.",
    options: [
      {
        id: "t2a",
        label: "Crisp & action-first",
        reply:
          "On it, Vikram—your GST invoice PDF for #5510 is attached to your email now. Reply if you need the company name edited.",
        isMatch: true,
        explanation: "Matches his pace: zero fluff, done in one sentence.",
      },
      {
        id: "t2b",
        label: "Chatty & long",
        reply:
          "Hope your Tuesday is going amazing! First let me tell you about our billing portal where you can browse all your past orders step by step…",
        isMatch: false,
        explanation: "Too wordy for someone explicitly between meetings.",
      },
      {
        id: "t2c",
        label: "Defensive",
        reply: "Invoices are auto-sent after delivery, check your spam folder.",
        isMatch: false,
        explanation: "Pushes work onto a time-crunched customer.",
      },
    ],
  },
  {
    id: "tm-3",
    personaTag: "Loyal repeat customer",
    customerName: "Zoya",
    customerMessage:
      "Hey team! Been ordering for 2 years—any chance you can swap the colour on my pending gift?",
    options: [
      {
        id: "t3a",
        label: "Appreciative & helpful",
        reply:
          "Always love seeing you here, Zoya! Since it hasn't packed yet, I've swapped it to sage green for you.",
        isMatch: true,
        explanation: "Recognizes loyalty warmly and delivers fast.",
      },
      {
        id: "t3b",
        label: "Cold & generic",
        reply: "Ticket #8821 logged. Change request subject to warehouse queue.",
        isMatch: false,
        explanation: "Treats a 2-year loyal customer like an anonymous ticket.",
      },
      {
        id: "t3c",
        label: "Over-familiar",
        reply: "OMG bestie yes!! Sage green is literally iconic lol!",
        isMatch: false,
        explanation: "Too informal—keep warmth professional.",
      },
    ],
  },
  {
    id: "tm-4",
    personaTag: "Confused non-tech user",
    customerName: "Mr. Nair",
    customerMessage:
      "I keep tapping the blue button and nothing opens. I'm not very good with apps.",
    options: [
      {
        id: "t4a",
        label: "Patient & step-by-step",
        reply:
          "No worries at all, Mr. Nair—let's do it together. Tap 'Orders' at the bottom, then I've sent a direct 1-tap link to your SMS too.",
        isMatch: true,
        explanation: "Removes shame, uses plain directions, and offers an easy shortcut.",
      },
      {
        id: "t4b",
        label: "Jargon-heavy",
        reply: "Clear your browser cache, disable ad-blockers, and force-refresh the PWA.",
        isMatch: false,
        explanation: "Technical jargon overwhelms non-tech users.",
      },
      {
        id: "t4c",
        label: "Condescending",
        reply: "It's literally right there in the middle of the screen.",
        isMatch: false,
        explanation: "Makes the customer feel embarrassed.",
      },
    ],
  },
  {
    id: "tm-5",
    personaTag: "Frustrated after repeat issue",
    customerName: "Karan",
    customerMessage:
      "This is the second time my sensor stopped syncing in a month. Really losing patience.",
    options: [
      {
        id: "t5a",
        label: "Accountable & decisive",
        reply:
          "You're right to be frustrated—twice in one month isn't acceptable. I'm sending a brand-new unit today with a pre-tested batch.",
        isMatch: true,
        explanation: "Owns the repeat failure and escalates to a decisive fix.",
      },
      {
        id: "t5b",
        label: "Copy-paste script",
        reply: "Have you tried turning Bluetooth off and on again?",
        isMatch: false,
        explanation: "Basic troubleshooting feels insulting on a repeat defect.",
      },
      {
        id: "t5c",
        label: "Dismissive",
        reply: "Electronics sometimes glitch, that's normal.",
        isMatch: false,
        explanation: "Minimizes a genuine quality problem.",
      },
    ],
  },
] as const;
