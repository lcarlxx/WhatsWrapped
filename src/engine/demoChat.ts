/**
 * 100% fictional synthetic WhatsApp group chat ("The Night Owls") spanning 2026
 * so anyone visiting WhatsWrapped can test every chart, receipt, quiz, and
 * trading card in one click before exporting their own chat.
 */

const MEMBERS = ['Maya', 'Zane', 'Priya', 'Devon', 'Chloe', 'Tobi', 'Sora', 'Mateo'];

const NORMAL_LINES = [
  'wait who actually remembers what we planned for Friday?? 😂',
  'I am literally 5 minutes away (I have not put shoes on yet)',
  'bro why is this group chat always awake at the worst possible hour 💀',
  'honestly hot take: iced coffee in winter is elite and I will not argue',
  'unpopular opinion: pineapple on pizza is actually underrated, fight me',
  'hear me out — we should rent a cabin this weekend and pretend we have no deadlines',
  'no because why did that sound so much smarter in my head 😭😭',
  'LMAOOOO I am crying why did you actually say that out loud',
  'hahaha stop I cannot breathe right now 💀💀',
  'wait did everyone just ghost me for two hours straight?',
  'proud of you!! you absolutely crushed that presentation 🔥👏',
  'happy birthday legend!! ❤️🎉 hope this year treats you like royalty',
  'congrats!! we are celebrating tonight no excuses 🙌🔥',
  'love you guys fr, this chat is literally my daily therapy 🫶',
  'yo that was lowkey the most unhinged fever dream I have ever read',
  'delete this immediately before someone screenshots it for December 💀',
  'shut up you are literally the most delusional person in this chat 😂',
  'cooked him in under sixty seconds, generational clapback 💀🔥',
  'my bad guys I forgot to reply for three business days',
  'im sorry I slept through the alarm again 😭',
  'can somebody explain what happened while I was gone for 20 minutes??',
  'WHO LEFT THE GROUP CHAT ON READ AGAIN',
  'I just watched the craziest movie and nobody is allowed to spoil the ending',
  'ok hear me out, if we leave at 7 we still get there by 8:30 right?',
  'this is why nobody lets Zane make the itinerary anymore 😭',
  'Sora dropping one message a week and it is always an absolute banger',
  'Maya treating this group chat like a full-time 9-to-5 shift 😂',
  'Devon really just typed a 40-word thesis to justify skipping gym today',
  'Tobi sending 14 stickers in a row instead of answering a yes/no question 💀',
  '<Media omitted>',
  'This message was deleted',
];

const LONG_ESSAY =
  'Okay everyone pause for a second because I need to unpack the entire timeline of what happened yesterday at the coffee shop. First of all, Devon swore we were meeting at 4 PM sharp, showed up at 4:47 carrying two iced lattes like nothing happened, and then tried to convince the barista that our table had been reserved since Tuesday. Meanwhile Priya and Chloe were already halfway through ranking every album of the decade on a napkin, Zane was arguing with a stranger about whether hotdogs are sandwiches, and Mateo accidentally joined the wrong booth for ten whole minutes before realizing nobody there knew his name. Honestly I would not trade this chaotic squad for anything in the universe.';

function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function generateDemoChatText(): string {
  const lines: string[] = [];
  let seed = 2026042;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const weights = [0.22, 0.17, 0.15, 0.13, 0.11, 0.09, 0.07, 0.06];
  const pickMember = (): string => {
    const r = rand();
    let acc = 0;
    for (let i = 0; i < MEMBERS.length; i++) {
      acc += weights[i];
      if (r <= acc) return MEMBERS[i];
    }
    return MEMBERS[0];
  };

  lines.push('1/1/26, 00:03 - Maya: Happy New Year night owls!! First message of 2026 locked in 🎉🔥');
  lines.push('1/1/26, 00:04 - Zane: Bro waited with her finger on send at 11:59 💀');
  lines.push('1/1/26, 00:04 - Priya: LMAOOO classic Maya 😭😂');

  const monthCounts = [135, 92, 85, 110, 128, 95, 88, 64, 102, 115, 96, 120];
  let essayDone = false;
  let pollDone = false;

  for (let m = 1; m <= 12; m++) {
    const count = monthCounts[m - 1];
    const maxDay = m === 2 ? 28 : [4, 6, 9, 11].includes(m) ? 30 : 31;

    if (m === 3) {
      lines.push(`3/14/26, 21:15 - Maya changed this group's icon`);
    }
    if (m === 6) {
      lines.push(`6/22/26, 19:40 - Zane changed the subject from "Late Night Crew" to "The Night Owls 🦉"`);
    }
    if (m === 9 && !pollDone) {
      pollDone = true;
      lines.push(
        `9/10/26, 20:10 - Priya: POLL: Friday dinner spot?\nOPTION: Street tacos (5 votes)\nOPTION: Late night ramen (4 votes)\nOPTION: Pizza at Chloe's (2 votes)`
      );
    }

    const timestamps: Array<{ day: number; h: number; min: number }> = [];
    for (let i = 0; i < count; i++) {
      const day = Math.min(maxDay, Math.max(1, Math.floor(rand() * maxDay) + 1));
      // Bias toward evening/night hours (18..23 and 0..3)
      const bucket = rand();
      let h = 21;
      if (bucket < 0.16) h = Math.floor(rand() * 4); // 0..3 AM
      else if (bucket < 0.24) h = 6 + Math.floor(rand() * 3); // 6..8 AM
      else if (bucket < 0.52) h = 12 + Math.floor(rand() * 6); // 12..17
      else h = 18 + Math.floor(rand() * 6); // 18..23
      const min = Math.floor(rand() * 60);
      timestamps.push({ day, h, min });
    }

    // Add one peak burst cluster in May
    if (m === 5) {
      for (let b = 0; b < 9; b++) timestamps.push({ day: 18, h: 22, min: 14 });
    }

    timestamps.sort((a, b) => a.day - b.day || a.h - b.h || a.min - b.min);

    for (let i = 0; i < timestamps.length; i++) {
      const { day, h, min } = timestamps[i];
      const sender = pickMember();
      let text = NORMAL_LINES[Math.floor(rand() * NORMAL_LINES.length)];
      if (m === 7 && !essayDone && i === 30) {
        essayDone = true;
        text = LONG_ESSAY;
      }
      lines.push(`${m}/${day}/26, ${pad(h)}:${pad(min)} - ${sender}: ${text}`);

      // Occasional quick clapback + laugh pile
      if (i % 29 === 5) {
        const replyMin = Math.min(59, min + 1);
        const responder = MEMBERS[(MEMBERS.indexOf(sender) + 1) % MEMBERS.length];
        const laugher1 = MEMBERS[(MEMBERS.indexOf(sender) + 2) % MEMBERS.length];
        const laugher2 = MEMBERS[(MEMBERS.indexOf(sender) + 3) % MEMBERS.length];
        lines.push(`${m}/${day}/26, ${pad(h)}:${pad(replyMin)} - ${responder}: Shut up that is the most delusional take I have heard all year 😂💀`);
        lines.push(`${m}/${day}/26, ${pad(h)}:${pad(replyMin)} - ${laugher1}: LMAOOOO cooked 💀💀`);
        lines.push(`${m}/${day}/26, ${pad(h)}:${pad(replyMin)} - ${laugher2}: hahaha I am crying 😭😂`);
      }
    }
  }

  return lines.join('\n');
}
