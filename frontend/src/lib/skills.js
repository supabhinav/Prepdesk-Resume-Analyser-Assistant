// Display names for skills the backend returns in lower/title case ("Aws", "node.js", "ci/cd").
const CANONICAL = {
  aws: 'AWS', gcp: 'GCP', azure: 'Azure', css: 'CSS', html: 'HTML', sql: 'SQL', mysql: 'MySQL',
  postgresql: 'PostgreSQL', postgres: 'Postgres', mongodb: 'MongoDB', redis: 'Redis',
  javascript: 'JavaScript', typescript: 'TypeScript', 'node.js': 'Node.js', nodejs: 'Node.js',
  'next.js': 'Next.js', react: 'React', angular: 'Angular', vue: 'Vue', graphql: 'GraphQL',
  grpc: 'gRPC', rest: 'REST', restful: 'RESTful', 'ci/cd': 'CI/CD', cicd: 'CI/CD', git: 'Git',
  github: 'GitHub', gitlab: 'GitLab', docker: 'Docker', kubernetes: 'Kubernetes', k8s: 'K8s',
  fastapi: 'FastAPI', django: 'Django', flask: 'Flask', nlp: 'NLP', pytorch: 'PyTorch',
  tensorflow: 'TensorFlow', numpy: 'NumPy', pandas: 'pandas', langchain: 'LangChain', faiss: 'FAISS',
  ios: 'iOS', 'c#': 'C#', 'c++': 'C++', '.net': '.NET', golang: 'Go', 'power bi': 'Power BI',
  powerbi: 'Power BI', tailwind: 'Tailwind', jira: 'Jira', agile: 'Agile', scrum: 'Scrum',
  'spring boot': 'Spring Boot', springboot: 'Spring Boot', microservices: 'Microservices',
  'machine learning': 'Machine learning', machinelearning: 'Machine learning',
  'deep learning': 'Deep learning', deeplearning: 'Deep learning', ci: 'CI', cd: 'CD',
}

export function prettySkill(skill) {
  if (!skill) return ''
  const key = String(skill).trim().toLowerCase()
  if (CANONICAL[key]) return CANONICAL[key]
  return key.charAt(0).toUpperCase() + key.slice(1)
}

/** Pretty-print and de-duplicate a list of skills. */
export function prettySkills(list = []) {
  const seen = new Set()
  return list.map(prettySkill).filter((s) => s && !seen.has(s) && seen.add(s))
}
