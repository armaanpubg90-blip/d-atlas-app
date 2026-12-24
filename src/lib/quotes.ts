export interface Quote {
  id: number;
  text: string;
  author: string;
}

export const QUOTES: Quote[] = [
  { id: 1, text: "We are what we repeatedly do. Excellence, then, is not an act, but a habit.", author: "Will Durant" },
  { id: 2, text: "It does not matter how slowly you go as long as you do not stop.", author: "Confucius" },
  { id: 3, text: "The journey of a thousand miles begins with a single step.", author: "Lao Tzu" },
  { id: 4, text: "You have power over your mind, not outside events. Realize this, and you will find strength.", author: "Marcus Aurelius" },
  { id: 5, text: "First say to yourself what you would be; and then do what you have to do.", author: "Epictetus" },
  { id: 6, text: "It is not that we have a short time to live, but that we waste a lot of it.", author: "Seneca" },
  { id: 7, text: "An investment in knowledge pays the best interest.", author: "Benjamin Franklin" },
  { id: 8, text: "Well done is better than well said.", author: "Benjamin Franklin" },
  { id: 9, text: "Little strokes fell great oaks.", author: "Benjamin Franklin" },
  { id: 10, text: "The impediment to action advances action. What stands in the way becomes the way.", author: "Marcus Aurelius" },
  { id: 11, text: "Waste no more time arguing about what a good man should be. Be one.", author: "Marcus Aurelius" },
  { id: 12, text: "No man is free who is not master of himself.", author: "Epictetus" },
  { id: 13, text: "Luck is what happens when preparation meets opportunity.", author: "Seneca" },
  { id: 14, text: "He who has a why to live can bear almost any how.", author: "Friedrich Nietzsche" },
  { id: 15, text: "The unexamined life is not worth living.", author: "Socrates" },
  { id: 16, text: "Knowing yourself is the beginning of all wisdom.", author: "Aristotle" },
  { id: 17, text: "Patience is bitter, but its fruit is sweet.", author: "Jean-Jacques Rousseau" },
  { id: 18, text: "Genius is one percent inspiration and ninety-nine percent perspiration.", author: "Thomas Edison" },
  { id: 19, text: "It always seems impossible until it is done.", author: "Nelson Mandela" },
  { id: 20, text: "Live as if you were to die tomorrow. Learn as if you were to live forever.", author: "Mahatma Gandhi" },
  { id: 21, text: "The future depends on what you do today.", author: "Mahatma Gandhi" },
  { id: 22, text: "What we fear doing most is usually what we most need to do.", author: "Tim Ferriss" },
  { id: 23, text: "You do not rise to the level of your goals. You fall to the level of your systems.", author: "James Clear" },
  { id: 24, text: "Every action you take is a vote for the type of person you wish to become.", author: "James Clear" },
  { id: 25, text: "Discipline equals freedom.", author: "Jocko Willink" },
  { id: 26, text: "The man who moves a mountain begins by carrying away small stones.", author: "Confucius" },
  { id: 27, text: "Our greatest glory is not in never falling, but in rising every time we fall.", author: "Confucius" },
  { id: 28, text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { id: 29, text: "Do what you can, with what you have, where you are.", author: "Theodore Roosevelt" },
  { id: 30, text: "A reader lives a thousand lives before he dies.", author: "George R. R. Martin" },
  { id: 31, text: "The more that you read, the more things you will know.", author: "Dr. Seuss" },
  { id: 32, text: "Energy and persistence conquer all things.", author: "Benjamin Franklin" },
  { id: 33, text: "Success is the sum of small efforts, repeated day in and day out.", author: "Robert Collier" },
  { id: 34, text: "Fall seven times, stand up eight.", author: "Japanese proverb" },
  { id: 35, text: "A year from now you may wish you had started today.", author: "Karen Lamb" },
  { id: 36, text: "Quality is not an act, it is a habit.", author: "Will Durant" },
  { id: 37, text: "The only person you are destined to become is the person you decide to be.", author: "Ralph Waldo Emerson" },
  { id: 38, text: "Sleep is the best meditation.", author: "Dalai Lama" },
  { id: 39, text: "Take care of your body. It is the only place you have to live.", author: "Jim Rohn" },
  { id: 40, text: "Motivation is what gets you started. Habit is what keeps you going.", author: "Jim Rohn" },
];

/**
 * Picks the next quote: one not shown yet in this cycle and never the current one.
 * When every quote has been seen, the cycle starts again.
 */
export function pickNextQuote(seen: number[], current: number | null, random: () => number = Math.random): { quote: Quote; seen: number[] } {
  const known = new Set(QUOTES.map((q) => q.id));
  let seenIds = seen.filter((id) => known.has(id));
  let pool = QUOTES.filter((q) => !seenIds.includes(q.id) && q.id !== current);
  if (pool.length === 0) {
    seenIds = [];
    pool = QUOTES.filter((q) => q.id !== current);
  }
  const quote = pool[Math.floor(random() * pool.length)] ?? QUOTES[0]!;
  return { quote, seen: [...seenIds, quote.id] };
}

export const quoteById = (id: number | null | undefined): Quote | undefined => QUOTES.find((q) => q.id === id);
