import type { ExamDef, ExamKey, Subject, TaskType } from '../lib/types';

const GENERAL: Subject = {
  name: 'Tests and practice',
  group: 'Tests and practice',
  general: true,
  topics: ['Full-length mock test', 'Sectional test', 'Previous-year paper', 'Error log review']
};

const A = 'A · Basic Science, Maths and Analytics (60 marks)';
const B = 'B · Logical Capability (20 marks)';
const C = 'C · Mental Reasoning (20 marks)';
const EM = 'Engineering Mathematics';
const CS = 'Computer Science core';

export const EXAMS: Record<ExamKey, ExamDef> = {
  gate: {
    name: 'GATE 2027',
    short: 'GATE',
    sub: 'Computer Science and IT · IIT Madras',
    subjects: [
      { name: 'Discrete Mathematics', group: EM, topics: ['Propositional logic', 'First-order logic', 'Sets', 'Relations', 'Functions', 'Partial orders and lattices', 'Monoids', 'Groups', 'Graph connectivity', 'Graph matching', 'Graph colouring', 'Counting', 'Recurrence relations', 'Generating functions'] },
      { name: 'Linear Algebra', group: EM, topics: ['Matrices', 'Determinants', 'Systems of linear equations', 'Eigenvalues and eigenvectors', 'LU decomposition'] },
      { name: 'Calculus', group: EM, topics: ['Limits', 'Continuity and differentiability', 'Maxima and minima', 'Mean value theorem', 'Integration'] },
      { name: 'Probability and Statistics', group: EM, topics: ['Random variables', 'Uniform distribution', 'Normal distribution', 'Exponential distribution', 'Poisson distribution', 'Binomial distribution', 'Mean, median, mode, standard deviation', 'Conditional probability', 'Bayes theorem'] },
      { name: 'Digital Logic', group: CS, topics: ['Boolean algebra', 'Minimization (K-map, tabular method)', 'Combinational circuits', 'Sequential circuits', 'Number representation (fixed point)', 'Floating-point arithmetic'] },
      { name: 'Computer Organization and Architecture', group: CS, topics: ['Instruction set and addressing modes', 'ALU design', 'Control unit (hardwired, microprogrammed)', 'Memory interfacing and hierarchy', 'Cache memory mapping', 'I/O interface (interrupt and DMA)', 'Instruction pipelining', 'Pipeline hazards'] },
      { name: 'Programming and Data Structures', group: CS, topics: ['Programming in C', 'Recursion', 'Arrays', 'Stacks', 'Queues', 'Linked lists', 'Trees', 'Binary search trees', 'Binary heaps', 'Graphs'] },
      { name: 'Algorithms', group: CS, topics: ['Searching', 'Sorting', 'Hashing', 'Asymptotic time and space complexity', 'Greedy', 'Dynamic programming', 'Divide and conquer', 'Graph traversals', 'Minimum spanning trees', 'Shortest paths'] },
      { name: 'Theory of Computation', group: CS, topics: ['Regular expressions and finite automata', 'Context-free grammars and PDA', 'Regular and context-free languages', 'Pumping lemma', 'Turing machines', 'Undecidability'] },
      { name: 'Compiler Design', group: CS, topics: ['Lexical analysis', 'Parsing', 'Syntax-directed translation', 'Runtime environments', 'Intermediate code generation', 'Local optimisation', 'Data flow analyses'] },
      { name: 'Operating System', group: CS, topics: ['System calls', 'Processes', 'Threads', 'Inter-process communication', 'Concurrency and synchronization', 'Deadlock', 'CPU and I/O scheduling', 'Memory management', 'Virtual memory', 'File systems'] },
      { name: 'Databases', group: CS, topics: ['ER model', 'Relational algebra', 'Tuple calculus', 'SQL', 'Integrity constraints', 'Normal forms', 'File organization', 'Indexing (B and B+ trees)', 'Transactions', 'Concurrency control'] },
      { name: 'Computer Networks', group: CS, topics: ['Principles of layering', 'Switching (circuit, packet, virtual circuit)', 'Performance metrics', 'Error detection', 'Medium access control', 'Ethernet', 'Distance vector and link state routing', 'IPv4, fragmentation, CIDR', 'Network address translation', 'TCP flow control', 'TCP congestion control', 'Socket API', 'DNS', 'HTTP'] },
      GENERAL
    ]
  },
  rrb: {
    name: 'RRB Station Master',
    short: 'RRB',
    sub: 'CEN 08/2026 · Railway Recruitment Board',
    subjects: [
      { name: 'Mathematics', group: A, topics: ['Number system', 'Ratio and proportions', 'Averages', 'Percentages', 'Profit, loss and discounts', 'Time, speed, distance', 'Power and work', 'Algebra', 'Linear equations', 'Arithmetic progression', 'LCM, HCF', 'Geometry and trigonometry', 'Area and volumes', 'Probability and statistics'] },
      { name: 'Basic Science', group: A, topics: ['Units', 'Measurements', 'Mass, weight and density', 'Work, power, energy', 'Kinetic energy', 'Friction', 'Speed, velocity, relative velocity', 'Heat and temperature', 'Basic electricity', 'Levers and simple machines'] },
      { name: 'Data Analysis and Interpretation', group: A, topics: ['Charts', 'Graphs', 'Scatter plot', 'Pie chart', 'Statistical curve distribution', 'Venn diagrams', 'Data sufficiency', 'Data arrangement'] },
      { name: 'Logical Reasoning', group: B, topics: ['Binary logic', 'Syllogism', 'Clocks and calendars', 'Assumptions', 'Blood relations', 'Family tree', 'Logic-based puzzles'] },
      { name: 'Reading Comprehension', group: B, topics: ['History', 'Society', 'Literature', 'Science', 'Environment', 'Abstract', 'Mythology', 'Technology', 'Culture'] },
      { name: 'Mental Reasoning', group: C, topics: ['Analogy', 'Series completion', 'Coding-decoding', 'Ranking and arrangements'] },
      GENERAL
    ]
  }
};

export const TYPES: Record<TaskType, string> = {
  study: 'Study',
  revise: 'Revise',
  practice: 'Practice',
  pyq: 'Previous-year questions',
  mock: 'Mock test'
};

export const EXAM_KEYS: ExamKey[] = ['gate', 'rrb'];

export function findSubject(exam: ExamKey, name: string): Subject | undefined {
  return EXAMS[exam].subjects.find((s) => s.name === name);
}
