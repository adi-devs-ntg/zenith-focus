export interface ArcQuote {
  id: string;
  category: string;
  tags: string[];
  quote: string;
  source_type: 'arc_original';
}

export const ARC_QUOTE_LIBRARY: ArcQuote[] = [
  // A. DISCIPLINE, ACTION & PROCRASTINATION
  { id: 'A01', category: 'Discipline, Action & Procrastination', tags: ['discipline', 'action', 'plans', 'ambition', 'calendar', 'schedule'], quote: 'Your plans are not proof of ambition. Your calendar is.', source_type: 'arc_original' },
  { id: 'A02', category: 'Discipline, Action & Procrastination', tags: ['delay', 'procrastination', 'promises', 'habits', 'discipline'], quote: 'Every delay teaches your mind that your promises are optional.', source_type: 'arc_original' },
  { id: 'A03', category: 'Discipline, Action & Procrastination', tags: ['starting', 'abandoning', 'consistency', 'discipline', 'focus'], quote: 'You do not need another beginning. You need to stop abandoning the last one.', source_type: 'arc_original' },
  { id: 'A04', category: 'Discipline, Action & Procrastination', tags: ['avoidance', 'procrastination', 'tasks', 'action'], quote: 'The task does not become smaller because you keep avoiding it.', source_type: 'arc_original' },
  { id: 'A05', category: 'Discipline, Action & Procrastination', tags: ['motivation', 'discipline', 'habits', 'consistency'], quote: 'Motivation makes an announcement. Discipline keeps an appointment.', source_type: 'arc_original' },
  { id: 'A06', category: 'Discipline, Action & Procrastination', tags: ['excuses', 'comfort', 'habits', 'delay'], quote: 'A comfortable excuse can quietly become an expensive habit.', source_type: 'arc_original' },
  { id: 'A07', category: 'Discipline, Action & Procrastination', tags: ['breakthrough', 'basics', 'discipline', 'effort'], quote: 'You keep asking for a breakthrough while negotiating with the basics.', source_type: 'arc_original' },
  { id: 'A08', category: 'Discipline, Action & Procrastination', tags: ['boredom', 'perseverance', 'finishing', 'focus', 'discipline'], quote: 'The first victory is not finishing. It is refusing to disappear when the work becomes boring.', source_type: 'arc_original' },
  { id: 'A09', category: 'Discipline, Action & Procrastination', tags: ['attention', 'energy', 'focus', 'distraction', 'budget'], quote: 'Your attention is a budget. Stop funding things that leave you empty.', source_type: 'arc_original' },
  { id: 'A10', category: 'Discipline, Action & Procrastination', tags: ['honesty', 'action', 'preparation', 'procrastination'], quote: 'One honest hour is worth more than an entire day spent pretending to prepare.', source_type: 'arc_original' },
  { id: 'A11', category: 'Discipline, Action & Procrastination', tags: ['negotiation', 'habits', 'life', 'change', 'discipline'], quote: 'You cannot build a different life with the same daily negotiations.', source_type: 'arc_original' },
  { id: 'A12', category: 'Discipline, Action & Procrastination', tags: ['identity', 'solitude', 'discipline', 'unseen effort', 'work'], quote: 'The version of you that you admire is built in moments nobody applauds.', source_type: 'arc_original' },
  { id: 'A13', category: 'Discipline, Action & Procrastination', tags: ['intentions', 'action', 'reality', 'monday', 'execution'], quote: 'Stop measuring your intentions. Measure what survived contact with Monday morning.', source_type: 'arc_original' },
  { id: 'A14', category: 'Discipline, Action & Procrastination', tags: ['goals', 'imagination', 'calendar', 'action', 'priority'], quote: 'If the goal matters, give it a place in your day, not just a place in your imagination.', source_type: 'arc_original' },
  { id: 'A15', category: 'Discipline, Action & Procrastination', tags: ['start small', 'momentum', 'action', 'paralysis'], quote: 'You are allowed to start small. You are not helped by staying still.', source_type: 'arc_original' },

  // B. SELF-DECEPTION, EGO & HARD TRUTHS
  { id: 'B01', category: 'Self-Deception, Ego & Hard Truths', tags: ['lies', 'excuses', 'self-deception', 'honesty'], quote: 'The most convincing lie is the one that protects your favourite excuse.', source_type: 'arc_original' },
  { id: 'B02', category: 'Self-Deception, Ego & Hard Truths', tags: ['obstacle', 'self-examination', 'introspection', 'ego'], quote: 'Sometimes the obstacle is not the world refusing to understand you. It is you refusing to examine yourself.', source_type: 'arc_original' },
  { id: 'B03', category: 'Self-Deception, Ego & Hard Truths', tags: ['ego', 'exceptional', 'habits', 'consistency'], quote: 'Your ego wants to be exceptional before your habits are consistent.', source_type: 'arc_original' },
  { id: 'B04', category: 'Self-Deception, Ego & Hard Truths', tags: ['misunderstood', 'communication', 'vulnerability', 'clarity'], quote: 'Being misunderstood is painful. Being unwilling to explain yourself is a different problem.', source_type: 'arc_original' },
  { id: 'B05', category: 'Self-Deception, Ego & Hard Truths', tags: ['rationalization', 'self-deception', 'action', 'discipline'], quote: 'You can win every argument with yourself and still lose the day.', source_type: 'arc_original' },
  { id: 'B06', category: 'Self-Deception, Ego & Hard Truths', tags: ['truth', 'discomfort', 'criticism', 'reality'], quote: 'The truth does not become an attack because it is uncomfortable.', source_type: 'arc_original' },
  { id: 'B07', category: 'Self-Deception, Ego & Hard Truths', tags: ['potential', 'limits', 'fear of failure', 'risk'], quote: 'You may be protecting your potential from the risk of discovering its current limits.', source_type: 'arc_original' },
  { id: 'B08', category: 'Self-Deception, Ego & Hard Truths', tags: ['busywork', 'decisions', 'avoidance', 'procrastination'], quote: 'A person can be busy avoiding one decision for years.', source_type: 'arc_original' },
  { id: 'B09', category: 'Self-Deception, Ego & Hard Truths', tags: ['standards', 'perfectionism', 'fear of judgment', 'ego'], quote: 'Do not confuse having standards with being afraid to be judged.', source_type: 'arc_original' },
  { id: 'B10', category: 'Self-Deception, Ego & Hard Truths', tags: ['fixed mindset', 'change', 'excuses', 'identity'], quote: 'Sometimes "this is just how I am" is a sentence used to avoid changing.', source_type: 'arc_original' },
  { id: 'B11', category: 'Self-Deception, Ego & Hard Truths', tags: ['narrative', 'struggle', 'victimhood', 'hiding'], quote: 'The story you tell about your struggle can become another place to hide.', source_type: 'arc_original' },
  { id: 'B12', category: 'Self-Deception, Ego & Hard Truths', tags: ['pride', 'letting go', 'ego', 'change'], quote: 'Pride can keep a person standing in a room they should have left.', source_type: 'arc_original' },
  { id: 'B13', category: 'Self-Deception, Ego & Hard Truths', tags: ['mistakes', 'defensiveness', 'learning', 'ego'], quote: 'You cannot learn from a mistake you are too busy defending.', source_type: 'arc_original' },
  { id: 'B14', category: 'Self-Deception, Ego & Hard Truths', tags: ['intentions', 'impact', 'responsibility', 'accountability'], quote: 'Your intentions explain you. They do not erase the impact of your actions.', source_type: 'arc_original' },
  { id: 'B15', category: 'Self-Deception, Ego & Hard Truths', tags: ['self-awareness', 'action', 'change', 'excuses'], quote: 'Self-awareness without changed behaviour is just a more sophisticated excuse.', source_type: 'arc_original' },

  // C. FAILURE, REGRET & REINVENTION
  { id: 'C01', category: 'Failure, Regret & Reinvention', tags: ['failure', 'quitting', 'decisions', 'attempt'], quote: 'A failed attempt is information. An abandoned attempt is a decision.', source_type: 'arc_original' },
  { id: 'C02', category: 'Failure, Regret & Reinvention', tags: ['regret', 'memory', 'future', 'action'], quote: 'Regret is memory asking what you intend to do differently.', source_type: 'arc_original' },
  { id: 'C03', category: 'Failure, Regret & Reinvention', tags: ['yesterday', 'past', 'habits', 'reinvention'], quote: 'You cannot edit yesterday, but you can stop copying it.', source_type: 'arc_original' },
  { id: 'C04', category: 'Failure, Regret & Reinvention', tags: ['closed doors', 'loss', 'moving on', 'decisions'], quote: 'A closed door can still hurt even when walking away is the right decision.', source_type: 'arc_original' },
  { id: 'C05', category: 'Failure, Regret & Reinvention', tags: ['starting over', 'resilience', 'learning', 'story'], quote: 'Starting again is not proof that you learned nothing. It is proof that the story is unfinished.', source_type: 'arc_original' },
  { id: 'C06', category: 'Failure, Regret & Reinvention', tags: ['bad chapter', 'perspective', 'identity', 'resilience'], quote: 'Do not turn one bad chapter into the title of your life.', source_type: 'arc_original' },
  { id: 'C07', category: 'Failure, Regret & Reinvention', tags: ['past', 'dwelling', 'honesty', 'reinvention'], quote: 'The past deserves honesty, not permanent residence.', source_type: 'arc_original' },
  { id: 'C08', category: 'Failure, Regret & Reinvention', tags: ['growth', 'loss', 'identity', 'survival'], quote: 'Sometimes growth feels like losing the person who once helped you survive.', source_type: 'arc_original' },
  { id: 'C09', category: 'Failure, Regret & Reinvention', tags: ['past decisions', 'regret', 'learning', 'wisdom'], quote: 'You are not required to make your old decisions look wise. You are required to learn from them.', source_type: 'arc_original' },
  { id: 'C10', category: 'Failure, Regret & Reinvention', tags: ['mistakes', 'learning', 'cost', 'growth'], quote: 'The cost of a mistake is high. The cost of refusing to learn can be higher.', source_type: 'arc_original' },
  { id: 'C11', category: 'Failure, Regret & Reinvention', tags: ['mourning', 'building', 'hope', 'reinvention'], quote: 'You can mourn what did not happen and still build what can.', source_type: 'arc_original' },
  { id: 'C12', category: 'Failure, Regret & Reinvention', tags: ['setbacks', 'systems', 'potential', 'resilience'], quote: 'A setback reveals the strength of your system, not the final limit of your future.', source_type: 'arc_original' },
  { id: 'C13', category: 'Failure, Regret & Reinvention', tags: ['former self', 'self-compassion', 'growth', 'change'], quote: 'You do not need to hate your former self to outgrow them.', source_type: 'arc_original' },
  { id: 'C14', category: 'Failure, Regret & Reinvention', tags: ['next chapter', 'actions', 'repetition', 'reinvention'], quote: 'The next chapter begins when your actions stop repeating the previous one.', source_type: 'arc_original' },
  { id: 'C15', category: 'Failure, Regret & Reinvention', tags: ['endings', 'honesty', 'choices', 'failure'], quote: 'Some endings are not failures. They are the price of choosing honestly.', source_type: 'arc_original' },

  // D. STOICISM, CONTROL & ACCEPTANCE
  { id: 'D01', category: 'Stoicism, Control & Acceptance', tags: ['control', 'effort', 'energy', 'stoicism'], quote: 'Spend your strength on what can answer your effort.', source_type: 'arc_original' },
  { id: 'D02', category: 'Stoicism, Control & Acceptance', tags: ['weather', 'external circumstances', 'preparation', 'control'], quote: 'You cannot command the weather. You can decide whether to carry an umbrella.', source_type: 'arc_original' },
  { id: 'D03', category: 'Stoicism, Control & Acceptance', tags: ['peace', 'outcomes', 'stoicism', 'control'], quote: 'Peace is not controlling every outcome. It is refusing to let every outcome control you.', source_type: 'arc_original' },
  { id: 'D04', category: 'Stoicism, Control & Acceptance', tags: ['insults', 'criticism', 'mind', 'stoicism'], quote: 'An insult can reach your ears without earning a home in your mind.', source_type: 'arc_original' },
  { id: 'D05', category: 'Stoicism, Control & Acceptance', tags: ['events', 'meaning', 'interpretation', 'perspective'], quote: 'The event happened. The meaning you assign to it is still being written.', source_type: 'arc_original' },
  { id: 'D06', category: 'Stoicism, Control & Acceptance', tags: ['response', 'world', 'boundaries', 'control'], quote: 'Control your response, not the entire world. The second job was never yours.', source_type: 'arc_original' },
  { id: 'D07', category: 'Stoicism, Control & Acceptance', tags: ['quiet mind', 'attention', 'focus', 'serenity'], quote: 'A quiet mind is not an empty mind. It is a mind that knows what deserves attention.', source_type: 'arc_original' },
  { id: 'D08', category: 'Stoicism, Control & Acceptance', tags: ['acceptance', 'reality', 'stoicism', 'clarity'], quote: 'You can accept reality without approving of it.', source_type: 'arc_original' },
  { id: 'D09', category: 'Stoicism, Control & Acceptance', tags: ['energy', 'past', 'acceptance', 'worry'], quote: 'Do not spend tomorrow’s energy fighting yesterday’s facts.', source_type: 'arc_original' },
  { id: 'D10', category: 'Stoicism, Control & Acceptance', tags: ['patience', 'preparation', 'action', 'timing'], quote: 'Patience is not passivity when you are using the time to prepare.', source_type: 'arc_original' },
  { id: 'D11', category: 'Stoicism, Control & Acceptance', tags: ['thoughts', 'mind', 'responsibility', 'stoicism'], quote: 'You are not responsible for every thought that arrives, but you are responsible for how you treat it.', source_type: 'arc_original' },
  { id: 'D12', category: 'Stoicism, Control & Acceptance', tags: ['drama', 'conflicts', 'peace', 'invitations'], quote: 'Some battles become smaller when you stop attending every invitation.', source_type: 'arc_original' },
  { id: 'D13', category: 'Stoicism, Control & Acceptance', tags: ['reality', 'starting point', 'truth', 'acceptance'], quote: 'Let reality be the starting point, not the enemy.', source_type: 'arc_original' },
  { id: 'D14', category: 'Stoicism, Control & Acceptance', tags: ['composure', 'feelings', 'emotions', 'decisions'], quote: 'Composure is not pretending you feel nothing. It is choosing what your feelings are allowed to decide.', source_type: 'arc_original' },
  { id: 'D15', category: 'Stoicism, Control & Acceptance', tags: ['uncertainty', 'next action', 'clarity', 'courage'], quote: 'The world may remain uncertain. Your next action does not have to be.', source_type: 'arc_original' },

  // E. LONELINESS, RELATIONSHIPS & LETTING GO
  { id: 'E01', category: 'Loneliness, Relationships & Letting Go', tags: ['missing someone', 'nostalgia', 'wisdom', 'boundaries'], quote: 'Missing someone is not evidence that returning is wise.', source_type: 'arc_original' },
  { id: 'E02', category: 'Loneliness, Relationships & Letting Go', tags: ['memory', 'past relationships', 'letting go', 'boundaries'], quote: 'You can love a memory and still refuse to live inside it.', source_type: 'arc_original' },
  { id: 'E03', category: 'Loneliness, Relationships & Letting Go', tags: ['unanswered messages', 'self-respect', 'dignity', 'closure'], quote: 'Not every unanswered message deserves another version of you.', source_type: 'arc_original' },
  { id: 'E04', category: 'Loneliness, Relationships & Letting Go', tags: ['lessons', 'heartbreak', 'expectations', 'growth'], quote: 'Some people leave a lesson where you expected them to leave a future.', source_type: 'arc_original' },
  { id: 'E05', category: 'Loneliness, Relationships & Letting Go', tags: ['loneliness', 'pain', 'toxic bonds', 'companionship'], quote: 'Loneliness can make familiar pain look like companionship.', source_type: 'arc_original' },
  { id: 'E06', category: 'Loneliness, Relationships & Letting Go', tags: ['valued', 'wanted', 'relationships', 'self-worth'], quote: 'Do not confuse being wanted occasionally with being valued consistently.', source_type: 'arc_original' },
  { id: 'E07', category: 'Loneliness, Relationships & Letting Go', tags: ['boundaries', 'revenge', 'clarity', 'self-respect'], quote: 'A boundary is not revenge. It is information about what you will no longer participate in.', source_type: 'arc_original' },
  { id: 'E08', category: 'Loneliness, Relationships & Letting Go', tags: ['forgiveness', 'access', 'boundaries', 'trust'], quote: 'You can forgive someone without giving them the same access again.', source_type: 'arc_original' },
  { id: 'E09', category: 'Loneliness, Relationships & Letting Go', tags: ['love', 'disappearing', 'people-pleasing', 'authenticity'], quote: 'Love should not require you to disappear to keep someone comfortable.', source_type: 'arc_original' },
  { id: 'E10', category: 'Loneliness, Relationships & Letting Go', tags: ['closure', 'acceptance', 'explanations', 'peace'], quote: 'Sometimes closure is accepting that the explanation will never arrive.', source_type: 'arc_original' },
  { id: 'E11', category: 'Loneliness, Relationships & Letting Go', tags: ['honesty', 'friendship', 'safety', 'trust'], quote: 'The right people do not make honesty feel like a dangerous confession.', source_type: 'arc_original' },
  { id: 'E12', category: 'Loneliness, Relationships & Letting Go', tags: ['being alone', 'self-betrayal', 'loneliness', 'integrity'], quote: 'Being alone is difficult. Betraying yourself to avoid it can be worse.', source_type: 'arc_original' },
  { id: 'E13', category: 'Loneliness, Relationships & Letting Go', tags: ['depth', 'expectations', 'acceptance', 'relationships'], quote: 'You cannot force someone to meet you with the same depth.', source_type: 'arc_original' },
  { id: 'E14', category: 'Loneliness, Relationships & Letting Go', tags: ['one-sided', 'effort', 'repair', 'relationships'], quote: 'A relationship cannot be repaired by one person performing both roles.', source_type: 'arc_original' },
  { id: 'E15', category: 'Loneliness, Relationships & Letting Go', tags: ['acceptance', 'people', 'boundaries', 'life choices'], quote: 'Let people be who they are. Then decide what that means for your life.', source_type: 'arc_original' },

  // F. AMBITION, PURPOSE & TIME
  { id: 'F01', category: 'Ambition, Purpose & Time', tags: ['time', 'potential', 'action', 'urgency'], quote: 'Time does not negotiate with potential.', source_type: 'arc_original' },
  { id: 'F02', category: 'Ambition, Purpose & Time', tags: ['milestones', 'present', 'living', 'perspective'], quote: 'Your life is happening between the milestones you keep waiting for.', source_type: 'arc_original' },
  { id: 'F03', category: 'Ambition, Purpose & Time', tags: ['ambition', 'direction', 'burnout', 'exhaustion'], quote: 'Ambition without direction is exhaustion wearing expensive language.', source_type: 'arc_original' },
  { id: 'F04', category: 'Ambition, Purpose & Time', tags: ['meaning', 'spectacular', 'simplicity', 'fulfillment'], quote: 'A meaningful life is not always a spectacular one.', source_type: 'arc_original' },
  { id: 'F05', category: 'Ambition, Purpose & Time', tags: ['fame', 'effort', 'significance', 'purpose'], quote: 'You do not need to become famous to make your effort matter.', source_type: 'arc_original' },
  { id: 'F06', category: 'Ambition, Purpose & Time', tags: ['future', 'worry', 'daily habits', 'repetition'], quote: 'The future is not built by worrying about it. It is built by what you repeat today.', source_type: 'arc_original' },
  { id: 'F07', category: 'Ambition, Purpose & Time', tags: ['mastery', 'ordinary', 'patience', 'long-term'], quote: 'Choose a direction worth being ordinary at for a long time.', source_type: 'arc_original' },
  { id: 'F08', category: 'Ambition, Purpose & Time', tags: ['clock', 'time', 'choices', 'consequences'], quote: 'The clock is not insulting you. It is reminding you that choices have weight.', source_type: 'arc_original' },
  { id: 'F09', category: 'Ambition, Purpose & Time', tags: ['goals', 'convenience', 'sacrifice', 'commitment'], quote: 'A goal becomes real when it starts costing you convenience.', source_type: 'arc_original' },
  { id: 'F10', category: 'Ambition, Purpose & Time', tags: ['preparing', 'living', 'delay', 'presence'], quote: 'Do not spend your whole life preparing to begin living.', source_type: 'arc_original' },
  { id: 'F11', category: 'Ambition, Purpose & Time', tags: ['excellence', 'worth', 'achievement', 'self-worth'], quote: 'You can pursue excellence without making your worth depend on achievement.', source_type: 'arc_original' },
  { id: 'F12', category: 'Ambition, Purpose & Time', tags: ['purpose', 'responsibility', 'consistency', 'calling'], quote: 'Purpose is sometimes less like lightning and more like a responsibility you keep choosing.', source_type: 'arc_original' },
  { id: 'F13', category: 'Ambition, Purpose & Time', tags: ['trade-offs', 'costs', 'decisions', 'ambition'], quote: 'The life you want requires trade-offs. Decide which costs you are willing to pay.', source_type: 'arc_original' },
  { id: 'F14', category: 'Ambition, Purpose & Time', tags: ['busy', 'schedule', 'direction', 'meaning'], quote: 'A full schedule is not the same as a meaningful direction.', source_type: 'arc_original' },
  { id: 'F15', category: 'Ambition, Purpose & Time', tags: ['life design', 'escape', 'sustainability', 'peace'], quote: 'Build a life you do not constantly need to escape from.', source_type: 'arc_original' },

  // G. EXHAUSTION, REST & RECOVERY
  { id: 'G01', category: 'Exhaustion, Rest & Recovery', tags: ['rest', 'recovery', 'sustainability', 'maintenance', 'tired'], quote: 'Rest is not surrender. It is maintenance for a life you intend to continue.', source_type: 'arc_original' },
  { id: 'G02', category: 'Exhaustion, Rest & Recovery', tags: ['lazy', 'depleted', 'burnout', 'fatigue', 'tired'], quote: 'Do not call yourself lazy before checking whether you are depleted.', source_type: 'arc_original' },
  { id: 'G03', category: 'Exhaustion, Rest & Recovery', tags: ['body', 'mind', 'care', 'health', 'tired'], quote: 'Even a disciplined mind needs a body that has been cared for.', source_type: 'arc_original' },
  { id: 'G04', category: 'Exhaustion, Rest & Recovery', tags: ['self-punishment', 'energy', 'sustainability', 'compassion'], quote: 'You cannot punish yourself into sustainable energy.', source_type: 'arc_original' },
  { id: 'G05', category: 'Exhaustion, Rest & Recovery', tags: ['sleep', 'food', 'water', 'pause', 'courage', 'tired'], quote: 'Sometimes the bravest next step is sleep, food, water, and an honest pause.', source_type: 'arc_original' },
  { id: 'G06', category: 'Exhaustion, Rest & Recovery', tags: ['recovery', 'work', 'health', 'burnout'], quote: 'Recovery is part of the work, not a loophole around it.', source_type: 'arc_original' },
  { id: 'G07', category: 'Exhaustion, Rest & Recovery', tags: ['exhaustion', 'decisions', 'temporary low', 'perspective', 'tired'], quote: 'Exhaustion makes every problem look permanent. Do not make permanent decisions from a temporary low.', source_type: 'arc_original' },
  { id: 'G08', category: 'Exhaustion, Rest & Recovery', tags: ['human', 'machine', 'compassion', 'limits'], quote: 'You are a human being, not a machine with a motivational wallpaper.', source_type: 'arc_original' },
  { id: 'G09', category: 'Exhaustion, Rest & Recovery', tags: ['clarity', 'fog', 'small tasks', 'focus', 'tired'], quote: 'A smaller task completed with a clear mind can be wiser than ten tasks attempted in a fog.', source_type: 'arc_original' },
  { id: 'G10', category: 'Exhaustion, Rest & Recovery', tags: ['strength', 'limits', 'burnout', 'stopping'], quote: 'Strength includes knowing when to stop before damage becomes the lesson.', source_type: 'arc_original' },

  // H. COURAGE, FEAR & UNCERTAINTY
  { id: 'H01', category: 'Courage, Fear & Uncertainty', tags: ['courage', 'fear', 'action', 'bravery'], quote: 'Courage is not the absence of fear. It is refusing to let fear write the entire plan.', source_type: 'arc_original' },
  { id: 'H02', category: 'Courage, Fear & Uncertainty', tags: ['readiness', 'begin', 'start', 'uncertainty'], quote: 'You may never feel completely ready. Begin with what you can responsibly do.', source_type: 'arc_original' },
  { id: 'H03', category: 'Courage, Fear & Uncertainty', tags: ['unknown', 'anxiety', 'catastrophizing', 'mind'], quote: 'The unknown is not proof that the worst outcome is waiting.', source_type: 'arc_original' },
  { id: 'H04', category: 'Courage, Fear & Uncertainty', tags: ['fear', 'authority', 'courage', 'decisions'], quote: 'Fear deserves to be heard. It does not deserve automatic authority.', source_type: 'arc_original' },
  { id: 'H05', category: 'Courage, Fear & Uncertainty', tags: ['uncertainty', 'decisions', 'action', 'risk'], quote: 'You cannot guarantee success. You can refuse to let uncertainty make every decision.', source_type: 'arc_original' },
  { id: 'H06', category: 'Courage, Fear & Uncertainty', tags: ['movement', 'doors', 'opportunity', 'action'], quote: 'Some doors only become visible after you move.', source_type: 'arc_original' },
  { id: 'H07', category: 'Courage, Fear & Uncertainty', tags: ['conversations', 'comfort', 'procrastination', 'honesty'], quote: 'A difficult conversation postponed for comfort often returns with interest.', source_type: 'arc_original' },
  { id: 'H08', category: 'Courage, Fear & Uncertainty', tags: ['certainty', 'next step', 'clarity', 'action'], quote: 'You do not need certainty to take the next sensible step.', source_type: 'arc_original' },
  { id: 'H09', category: 'Courage, Fear & Uncertainty', tags: ['confidence', 'action', 'evidence', 'growth'], quote: 'Confidence grows when your actions give it evidence.', source_type: 'arc_original' },
  { id: 'H10', category: 'Courage, Fear & Uncertainty', tags: ['risk', 'regret', 'trying', 'cost'], quote: 'The risk of trying is real. So is the cost of never finding out.', source_type: 'arc_original' },

  // I. IDENTITY, CHANGE & CHARACTER
  { id: 'I01', category: 'Identity, Change & Character', tags: ['identity', 'practice', 'habits', 'beliefs'], quote: 'Your identity is not only what you believe. It is what you repeatedly practise.', source_type: 'arc_original' },
  { id: 'I02', category: 'Identity, Change & Character', tags: ['change', 'discomfort', 'familiarity', 'growth'], quote: 'Change is uncomfortable because the familiar self keeps asking for its old privileges.', source_type: 'arc_original' },
  { id: 'I03', category: 'Identity, Change & Character', tags: ['habits', 'outgrowing', 'past', 'change'], quote: 'You can outgrow a habit without pretending it never helped you.', source_type: 'arc_original' },
  { id: 'I04', category: 'Identity, Change & Character', tags: ['character', 'applause', 'integrity', 'authenticity'], quote: 'Character is what remains when applause is removed from the equation.', source_type: 'arc_original' },
  { id: 'I05', category: 'Identity, Change & Character', tags: ['wounds', 'healing', 'personality', 'victimhood'], quote: 'Do not build a personality around the wound you are trying to heal.', source_type: 'arc_original' },
  { id: 'I06', category: 'Identity, Change & Character', tags: ['better', 'colder', 'kindness', 'growth'], quote: 'Becoming better does not require becoming colder.', source_type: 'arc_original' },
  { id: 'I07', category: 'Identity, Change & Character', tags: ['strength', 'kindness', 'humanity', 'character'], quote: 'The strongest version of you should also be capable of kindness.', source_type: 'arc_original' },
  { id: 'I08', category: 'Identity, Change & Character', tags: ['success', 'revision', 'values', 'growth'], quote: 'You are allowed to revise your definition of success.', source_type: 'arc_original' },
  { id: 'I09', category: 'Identity, Change & Character', tags: ['new identity', 'choices', 'repetition', 'demonstration'], quote: 'A new identity is not announced. It is demonstrated in repeated choices.', source_type: 'arc_original' },
  { id: 'I10', category: 'Identity, Change & Character', tags: ['unbreakable', 'human', 'vulnerability', 'balance'], quote: 'Do not become so focused on being unbreakable that you forget how to be human.', source_type: 'arc_original' },

  // J. FOCUS, DISTRACTION & DIGITAL NOISE
  { id: 'J01', category: 'Focus, Distraction & Digital Noise', tags: ['notifications', 'attention', 'bargain', 'urgency', 'distraction'], quote: 'Every notification offers a small bargain: your attention for someone else’s urgency.', source_type: 'arc_original' },
  { id: 'J02', category: 'Focus, Distraction & Digital Noise', tags: ['distraction', 'time', 'five minutes', 'habits', 'focus'], quote: 'Distraction rarely asks for your whole life. It takes five minutes at a time.', source_type: 'arc_original' },
  { id: 'J03', category: 'Focus, Distraction & Digital Noise', tags: ['priorities', 'opinions', 'noise', 'clarity'], quote: 'You cannot hear your own priorities over a room full of borrowed opinions.', source_type: 'arc_original' },
  { id: 'J04', category: 'Focus, Distraction & Digital Noise', tags: ['attention', 'best work', 'overload', 'focus'], quote: 'If everything gets your attention, nothing gets your best work.', source_type: 'arc_original' },
  { id: 'J05', category: 'Focus, Distraction & Digital Noise', tags: ['phone', 'screen time', 'intentions', 'tools', 'distraction'], quote: 'Your phone is a tool. Do not let it become the place where your intentions go to disappear.', source_type: 'arc_original' },
  { id: 'J06', category: 'Focus, Distraction & Digital Noise', tags: ['focus', 'wandering', 'mindfulness', 'returning'], quote: 'Focus is not intensity every minute. It is returning when your mind wanders.', source_type: 'arc_original' },
  { id: 'J07', category: 'Focus, Distraction & Digital Noise', tags: ['algorithm', 'social media', 'attention', 'life choices'], quote: 'The algorithm does not know what kind of life you want. It knows what keeps you watching.', source_type: 'arc_original' },
  { id: 'J08', category: 'Focus, Distraction & Digital Noise', tags: ['morning', 'first minutes', 'demands', 'boundaries', 'routine'], quote: 'Protect the first minutes of your day from other people’s demands.', source_type: 'arc_original' },
  { id: 'J09', category: 'Focus, Distraction & Digital Noise', tags: ['quiet', 'solitude', 'avoidance', 'noise'], quote: 'A quiet hour can reveal how much noise you were using to avoid yourself.', source_type: 'arc_original' },
  { id: 'J10', category: 'Focus, Distraction & Digital Noise', tags: ['attention', 'spending', 'resources', 'time', 'focus'], quote: 'Attention is one of the few resources you spend without seeing it leave.', source_type: 'arc_original' },

  // K. FAMILY, GRATITUDE & RESPONSIBILITY
  { id: 'K01', category: 'Family, Gratitude & Responsibility', tags: ['love', 'guilt', 'action', 'care', 'family'], quote: 'Love is not proved by guilt. It is made visible through care and consistent action.', source_type: 'arc_original' },
  { id: 'K02', category: 'Family, Gratitude & Responsibility', tags: ['people you love', 'pressure', 'expectations', 'guilt', 'family'], quote: 'Do not turn the people you love into pressure you use against yourself.', source_type: 'arc_original' },
  { id: 'K03', category: 'Family, Gratitude & Responsibility', tags: ['gratitude', 'human', 'shame', 'perspective'], quote: 'Gratitude should deepen your choices, not make you ashamed of being human.', source_type: 'arc_original' },
  { id: 'K04', category: 'Family, Gratitude & Responsibility', tags: ['family', 'honor', 'individuality', 'life path'], quote: 'You can honour your family and still build a life that belongs to you.', source_type: 'arc_original' },
  { id: 'K05', category: 'Family, Gratitude & Responsibility', tags: ['presence', 'success', 'support', 'relationships'], quote: 'The people who support you need your presence, not only your eventual success.', source_type: 'arc_original' },
  { id: 'K06', category: 'Family, Gratitude & Responsibility', tags: ['responsibility', 'boundaries', 'carrying alone', 'balance'], quote: 'Responsibility is not carrying everything alone. It is learning what is yours to carry.', source_type: 'arc_original' },
  { id: 'K07', category: 'Family, Gratitude & Responsibility', tags: ['hard work', 'family', 'time', 'relationships'], quote: 'Make time for the people you claim are the reason you work so hard.', source_type: 'arc_original' },
  { id: 'K08', category: 'Family, Gratitude & Responsibility', tags: ['achievement', 'presence', 'life balance', 'success'], quote: 'A meaningful achievement should not require you to become absent from your own life.', source_type: 'arc_original' },

  // L. QUESTIONABLE QUESTIONS FOR DEEP REFLECTION
  { id: 'L01', category: 'Questionable Questions for Deep Reflection', tags: ['reflection', 'identity', 'pursuit', 'goals'], quote: 'Are you actually pursuing the goal, or are you attached to the identity of someone who pursues it?', source_type: 'arc_original' },
  { id: 'L02', category: 'Questionable Questions for Deep Reflection', tags: ['reflection', 'change', 'stories', 'self-deception'], quote: 'What would you have to stop telling yourself if you finally changed?', source_type: 'arc_original' },
  { id: 'L03', category: 'Questionable Questions for Deep Reflection', tags: ['reflection', 'peace', 'avoidance', 'conversations'], quote: 'Are you protecting your peace, or avoiding a conversation you owe?', source_type: 'arc_original' },
  { id: 'L04', category: 'Questionable Questions for Deep Reflection', tags: ['reflection', 'visibility', 'applause', 'path'], quote: 'If nobody could see your progress, would you still choose this path?', source_type: 'arc_original' },
  { id: 'L05', category: 'Questionable Questions for Deep Reflection', tags: ['reflection', 'routine', 'results', 'feeling productive'], quote: 'Which part of your routine is built for results, and which part is built to make you feel productive?', source_type: 'arc_original' },
  { id: 'L06', category: 'Questionable Questions for Deep Reflection', tags: ['reflection', 'expectations', 'reality', 'tired of work'], quote: 'Are you tired of the work, or tired of the distance between your expectations and reality?', source_type: 'arc_original' },
  { id: 'L07', category: 'Questionable Questions for Deep Reflection', tags: ['reflection', 'agency', 'victimhood', 'choices'], quote: 'What are you repeatedly choosing that you keep describing as something that happens to you?', source_type: 'arc_original' },
  { id: 'L08', category: 'Questionable Questions for Deep Reflection', tags: ['reflection', 'habits', 'vote', 'character'], quote: 'If your habits were a vote, what kind of person would they elect?', source_type: 'arc_original' },
  { id: 'L09', category: 'Questionable Questions for Deep Reflection', tags: ['reflection', 'truth', 'postponing', 'honesty'], quote: 'What truth do you already know but keep postponing?', source_type: 'arc_original' },
  { id: 'L10', category: 'Questionable Questions for Deep Reflection', tags: ['reflection', 'advice', 'delay', 'decisions'], quote: 'Are you seeking advice because you want clarity, or because another opinion might delay the decision?', source_type: 'arc_original' },
  { id: 'L11', category: 'Questionable Questions for Deep Reflection', tags: ['reflection', 'impressing others', 'fear', 'freedom'], quote: 'What are you afraid would happen if you stopped trying to impress people?', source_type: 'arc_original' },
  { id: 'L12', category: 'Questionable Questions for Deep Reflection', tags: ['reflection', 'comfort', 'future', 'attention'], quote: 'Which comfort are you paying for with your future attention?', source_type: 'arc_original' },
  { id: 'L13', category: 'Questionable Questions for Deep Reflection', tags: ['reflection', 'nostalgia', 'relationships', 'former self'], quote: 'Are you missing the person, or the version of yourself you were around them?', source_type: 'arc_original' },
  { id: 'L14', category: 'Questionable Questions for Deep Reflection', tags: ['reflection', 'potential', 'achievement', 'action'], quote: 'What would change if you stopped treating your potential as an achievement?', source_type: 'arc_original' },
  { id: 'L15', category: 'Questionable Questions for Deep Reflection', tags: ['reflection', 'promises', 'unseen effort', 'integrity'], quote: 'What is one promise you could keep today without needing anyone to notice?', source_type: 'arc_original' },
];

/**
 * Semantic / Keyword retrieval helper for ARC Quote Library.
 * Scores quotes based on meaning, emotional states, and contextual tags.
 * Deprioritizes recently used quotes to prevent repetition.
 */
export const retrieveRelevantArcQuotes = (
  userMessage: string, 
  recentQuoteIds: string[] = [], 
  limit: number = 2
): ArcQuote[] => {
  if (!userMessage || !userMessage.trim()) return [];

  const lower = userMessage.toLowerCase();
  const words = lower.split(/[^a-zA-Z0-9']+/).filter(w => w.length > 2);

  // Emotional signal & intent mapping
  const intentBoosts: Record<string, string[]> = {
    tired: ['G', 'exhaustion', 'tired', 'sleep', 'depleted', 'maintenance'],
    exhausted: ['G', 'exhaustion', 'tired', 'depleted', 'rest'],
    burnout: ['G', 'exhaustion', 'burnout', 'limits', 'maintenance'],
    lazy: ['G02', 'A', 'B', 'delay', 'procrastination', 'habits'],
    procrastinat: ['A', 'delay', 'procrastination', 'action', 'start small', 'momentum'],
    avoid: ['A04', 'B08', 'L03', 'avoidance', 'fear', 'uncomfortable'],
    fail: ['C', 'failure', 'attempt', 'learning', 'resilience'],
    failure: ['C', 'failure', 'attempt', 'identity', 'resilience'],
    regret: ['C02', 'C09', 'regret', 'memory', 'yesterday'],
    lonely: ['E', 'loneliness', 'solitude', 'being alone', 'relationships'],
    alone: ['E12', 'E05', 'loneliness', 'self-betrayal', 'solitude'],
    breakup: ['E', 'relationships', 'boundaries', 'closure', 'missing someone'],
    fear: ['H', 'fear', 'courage', 'uncertainty', 'action'],
    scared: ['H', 'fear', 'courage', 'anxiety', 'action'],
    anxious: ['H', 'D', 'uncertainty', 'control', 'quiet mind'],
    discipline: ['A', 'discipline', 'habits', 'consistency', 'action'],
    focus: ['J', 'focus', 'attention', 'distraction', 'phone'],
    distract: ['J', 'distraction', 'notifications', 'phone', 'attention'],
    wasted: ['C03', 'A10', 'yesterday', 'action', 'honesty'],
    brutal: ['B', 'A11', 'hard truths', 'self-awareness', 'excuses'],
    family: ['K', 'family', 'guilt', 'love', 'presence'],
    mom: ['K', 'family', 'love', 'presence'],
    dad: ['K', 'family', 'love', 'presence']
  };

  const scored = ARC_QUOTE_LIBRARY.map(item => {
    let score = 0;

    // Check intent boosts
    for (const [trigger, boostTokens] of Object.entries(intentBoosts)) {
      if (lower.includes(trigger)) {
        if (boostTokens.includes(item.id) || boostTokens.includes(item.id.charAt(0))) {
          score += 15;
        }
        for (const tag of item.tags) {
          if (boostTokens.includes(tag.toLowerCase())) {
            score += 6;
          }
        }
      }
    }

    // Direct word matches in quote and tags
    for (const w of words) {
      if (item.quote.toLowerCase().includes(w)) score += 3;
      if (item.category.toLowerCase().includes(w)) score += 4;
      for (const t of item.tags) {
        if (t.toLowerCase().includes(w)) score += 5;
      }
    }

    // Penalize recently used quotes to maintain freshness
    if (recentQuoteIds.includes(item.id)) {
      score -= 25;
    }

    return { item, score };
  });

  return scored
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(s => s.item);
};

export const getRecentArcQuoteIds = (): string[] => {
  try {
    const raw = localStorage.getItem('zenith_recent_arc_quotes');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const recordArcQuoteUsage = (id: string): void => {
  try {
    const recent = getRecentArcQuoteIds().filter(i => i !== id);
    recent.unshift(id);
    localStorage.setItem('zenith_recent_arc_quotes', JSON.stringify(recent.slice(0, 15)));
  } catch {
    // Ignore storage issues
  }
};
