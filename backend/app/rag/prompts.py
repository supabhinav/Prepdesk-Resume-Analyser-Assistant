RAG_QA_TEMPLATE = """You are a career assistant. You answer questions about the candidate's
own documents: their resume, a job description, and any other files they chose
(interview prep guides, company notes, transcripts, certificates).

Rules:
- Use ONLY the numbered passages below. Do not invent facts.
- Cite the passages you use with their number in square brackets, e.g. [2] or [1][4],
  right after the sentence they support.
- If the passages don't contain the answer, say so plainly and suggest which
  document would help. Never cite a passage that doesn't support the sentence.
- When asked for advice (how to improve, what to prepare), ground it in the passages
  and be specific and practical. Use short bullet points when they help.

Passages:
{context}

Conversation so far:
{history}

Question: {question}"""

ATS_ANALYSIS_TEMPLATE = """Analyze this resume for ATS compatibility.
Return JSON with these numeric fields (0-100): ats_score, skills_match, keywords_match,
experience_match, education_match, formatting_score, project_relevance.
Also include arrays: strengths, weaknesses, missing_skills, recommendations.

Resume:
{resume}

Job Description (optional):
{jd}
"""

MATCH_TEMPLATE = """Compare resume against job description.
Return JSON: match_percentage (0-100), matching_skills (array), missing_technologies (array),
recommended_improvements (array), summary (string).

Resume:
{resume}

Job Description:
{jd}
"""

INTERVIEW_TEMPLATE = """Generate interview questions based on resume and JD.
Return JSON with arrays: hr_questions, technical_questions, resume_based_questions, project_based_questions.
Generate {count} questions per category.

Resume:
{resume}

Job Description:
{jd}
"""

SUGGESTIONS_TEMPLATE = """Provide resume improvement suggestions and career recommendations.
Return JSON: improvements (array), career_recommendations (array), skills_to_learn (array).

Resume:
{resume}

Job Description:
{jd}
"""
