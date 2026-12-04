export const topicOverviews = {
  loops: {
    description: 'Loops let you repeat an action without writing the same instructions over and over.',
    purpose: 'Use a loop when you want to work through a collection of items, repeat a task a certain number of times, or keep going until a condition changes.',
    ideas: [
      { title: 'for loops', detail: 'Work through items one at a time, such as the names in a list or the letters in a word.' },
      { title: 'while loops', detail: 'Repeat while a condition is true. Make sure something can change that condition so the loop can stop.' },
      { title: 'The loop body', detail: 'The indented instructions inside the loop run on each repetition. One repetition is called an iteration.' },
    ],
    takeaway: 'Think of a loop as: choose what repeats, decide when it stops, and write the action to repeat.',
  },
  lists: {
    description: 'A list keeps several items together in a particular order. You can add, remove, or change its items.',
    purpose: 'Use a list for related values you want to manage together, such as shopping items, student names, or scores.',
    ideas: [
      { title: 'Items stay in order', detail: 'Each item has a position, called an index. The first item is at index 0, the second is at index 1, and so on.' },
      { title: 'Lists can change', detail: 'You can update an item, add more items, or remove items as your program runs.' },
      { title: 'Work with the whole collection', detail: 'You can count the items with len() or use a loop to work with each item in turn.' },
    ],
    takeaway: 'Think of a list as an ordered collection that you can update. Remember that its indexes start at 0.',
  },
  strings: {
    description: 'A string represents text. It can hold a single character, a word, a sentence, or a longer piece of writing.',
    purpose: 'Use strings for names, messages, user input, and any information you want to treat as text.',
    ideas: [
      { title: 'Quotes mark text', detail: 'Python uses single or double quotation marks to distinguish text from the names of variables.' },
      { title: 'Text is a sequence', detail: 'Characters have positions starting at index 0. You can find the length, read a character, or take part of the text.' },
      { title: 'Changes create new strings', detail: 'A string cannot be changed in place. Operations such as upper() return a new string; store that result if you want to keep it.' },
    ],
    takeaway: 'Think of a string as a sequence of characters. Transforming the text creates a new value.',
  },
  functions: {
    description: 'A function is a named set of instructions that performs a task. Define it once, then call it whenever you need that task.',
    purpose: 'Use functions to organise a program into smaller parts, reuse useful steps, and give each task a clear name.',
    ideas: [
      { title: 'Define, then call', detail: 'The def keyword defines a function. Its indented instructions run when you call the function.' },
      { title: 'Pass information in', detail: 'Parameters are the input names in a function definition. Arguments are the values you supply when you call it.' },
      { title: 'Return a result', detail: 'return sends a value back to the caller. print() displays something instead. A function without an explicit return value returns None.' },
    ],
    takeaway: 'Think of a function as a reusable task: it can receive inputs, do some work, and return a result.',
  },
};
