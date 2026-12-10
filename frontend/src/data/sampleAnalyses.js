export const SAMPLE_ANALYSES = [
  {
    id: "sample-exec",
    badge: "Executive Brief",
    badgeColor: "blue",
    title: "Enterprise AI Adoption & Inference Economics (2026)",
    subtitle: "KPIs, pros/cons, risks & [P#] grounded claims",
    lens: "executive_brief",
    sourceLabel: "Sample: 2026 Enterprise AI Inference Report",
    full_text:
      "Enterprise spending on production AI inference surpassed training budgets for the first time in Q3 2026, reaching $42 billion globally across financial services, healthcare, and software engineering teams. Organizations shifting from monolithic frontier models to routed small-and-medium models reported a 64% reduction in per-request latency and a 58% drop in monthly token spend.\n\n" +
      "However, rapid deployment has exposed critical governance bottlenecks. Roughly 41% of surveyed engineering leaders cited unverified model hallucinations in customer-facing workflows as their primary blocker to full automation, while another 29% flagged unpredictable rate-limit throttling on shared cloud API tiers.\n\n" +
      "To mitigate these risks, high-performing teams are adopting citation-grounded retrieval pipelines, deterministic JSON schema validation, and tiered model fallbacks. Analysts project that by Q2 2027, over 70% of enterprise AI applications will require automated source-paragraph attribution before shipping to production.",
    summary: {
      summary:
        "Enterprise AI budgets have decisively shifted toward production inference ($42B globally in Q3 2026), driven by routed smaller models that cut latency by 64% and token costs by 58% [P1]. Despite strong ROI, 41% of teams face hallucination risks and 29% struggle with API rate throttling [P2], prompting rapid adoption of citation-grounded schemas and model fallbacks ahead of 2027 [P3].",
      sentiment: "Positive",
      tone: "Analytical",
      vocabulary: [
        {
          term: "Production Inference",
          definition: "Running trained AI models on live user inputs at scale rather than during initial model training [P1].",
        },
        {
          term: "Deterministic JSON Schema",
          definition: "Strict structural output constraints ensuring AI responses conform reliably to expected fields and types [P3].",
        },
        {
          term: "Source-Paragraph Attribution",
          definition: "Linking generated claims directly back to numbered source passages for verifiability [P3].",
        },
      ],
      metrics: {
        original_words: 148,
        summary_words: 56,
        compression_ratio: 62,
        reading_time_sec: 17,
        readability_label: "Executive / Technical",
      },
      audit: {
        fact_percentage: 86,
        opinion_percentage: 14,
        bias_rating: "Low / Balanced",
        tone_indicators: ["Data-driven", "Pragmatic"],
        missing_perspectives: ["Small-business cost barriers", "On-premise GPU hardware CapEx"],
        claims: [
          {
            claim: "Global enterprise inference spending reached $42B in Q3 2026.",
            status: "Supported",
            paragraph_id: 1,
            evidence_quote: "reaching $42 billion globally across financial services, healthcare, and software engineering teams",
          },
          {
            claim: "41% of engineering leaders cite hallucinations as their main automation blocker.",
            status: "Supported",
            paragraph_id: 2,
            evidence_quote: "41% of surveyed engineering leaders cited unverified model hallucinations in customer-facing workflows",
          },
        ],
      },
      entities: [
        { name: "$42 billion", type: "Metric", context: "Global Q3 2026 enterprise inference spend", paragraph_id: 1 },
        { name: "64% latency drop", type: "Metric", context: "Gain from routed small-and-medium models", paragraph_id: 1 },
        { name: "Q2 2027", type: "Date", context: "Projected 70% adoption of source attribution", paragraph_id: 3 },
      ],
      argument_map: {
        thesis: "Routed inference delivers major cost/latency gains, but requires citation grounding to overcome hallucination and rate-limit risks [P1, P2, P3].",
        supporting_claims: [
          "Smaller routed models cut latency by 64% and token spend by 58% [P1].",
          "Strict JSON schemas and fallbacks stabilize production reliability [P3].",
        ],
        counterarguments: [
          "41% of teams still block full automation due to unverified hallucinations [P2].",
          "29% experience rate-limit throttling on shared cloud tiers [P2].",
        ],
        conclusion: "70%+ of enterprise AI apps will enforce automated paragraph attribution by Q2 2027 [P3].",
      },
      lens_data: {
        bottom_line_impact:
          "Switching from monolithic models to routed architectures cuts inference costs by over half while maintaining low latency [P1]. Engineering teams must pair this shift with strict schema validation and citation grounding to eliminate hallucination blockers [P2, P3].",
        key_metrics: [
          { label: "Q3 2026 Inference Spend", value: "$42B", paragraph_id: 1 },
          { label: "Latency Reduction", value: "64%", paragraph_id: 1 },
          { label: "Token Cost Savings", value: "58%", paragraph_id: 1 },
          { label: "Hallucination Blocker Rate", value: "41%", paragraph_id: 2 },
        ],
        pros: [
          "64% lower per-request latency via model routing [P1]",
          "58% reduction in monthly token expenditure [P1]",
        ],
        cons: [
          "29% exposure to cloud API rate-limit throttling [P2]",
          "Additional engineering overhead for fallback routing [P3]",
        ],
        risks: [
          "Unverified hallucinations in customer-facing workflows (cited by 41%) [P2]",
        ],
        action_items: [
          {
            action: "Enforce deterministic JSON schemas and [P#] source attribution across production endpoints",
            priority: "High",
            deadline_or_horizon: "Before Q2 2027",
            paragraph_id: 3,
          },
        ],
      },
    },
  },
  {
    id: "sample-risk",
    badge: "Clause & Risk Scanner",
    badgeColor: "amber",
    title: "Cloud Vendor Master Services Agreement (MSA)",
    subtitle: "High/Medium risk clauses with verbatim quote verification",
    lens: "clause_risk_scanner",
    sourceLabel: "Sample: Vendor Cloud MSA Terms",
    full_text:
      "Customer shall pay all undisputed invoices within fifteen (15) calendar days of receipt. Late payments shall accrue interest at 1.5% per month, and Provider reserves the right to suspend API access immediately without prior written notice if any balance remains unpaid past thirty (30) days.\n\n" +
      "This Agreement automatically renews for successive twelve (12) month terms unless Customer delivers written notice of non-renewal at least ninety (90) days prior to the end of the then-current subscription period. Fees upon renewal may increase by up to 12% annually at Provider's sole discretion.\n\n" +
      "Provider's aggregate cumulative liability arising out of or related to this Agreement shall not exceed the total fees paid by Customer during the three (3) months immediately preceding the event giving rise to the claim, even in cases of data loss caused by Provider misconfiguration.",
    summary: {
      summary:
        "This Cloud MSA imposes strict payment windows (15-day net, 1.5% monthly interest, and suspension after 30 days) [P1], a rigid 90-day auto-renewal notice window with up to 12% annual price escalations [P2], and an aggressive 3-month fee liability cap that includes provider-caused data loss [P3].",
      sentiment: "Cautious",
      tone: "Legal / Formal",
      vocabulary: [
        {
          term: "Aggregate Cumulative Liability",
          definition: "The maximum total monetary damages a party can be required to pay across all claims under the contract [P3].",
        },
        {
          term: "Auto-Renewal Notice Window",
          definition: "The advance deadline required to cancel a contract before it locks in for another full term [P2].",
        },
      ],
      metrics: {
        original_words: 146,
        summary_words: 52,
        compression_ratio: 64,
        reading_time_sec: 16,
        readability_label: "Legal / Contract",
      },
      audit: {
        fact_percentage: 95,
        opinion_percentage: 5,
        bias_rating: "Vendor-Favorable",
        tone_indicators: ["Binding", "Restrictive"],
        missing_perspectives: ["Mutual indemnification carve-outs", "SLA uptime credits"],
        claims: [
          {
            claim: "API access can be suspended without prior notice after 30 days non-payment.",
            status: "Supported",
            paragraph_id: 1,
            evidence_quote: "reserves the right to suspend API access immediately without prior written notice",
          },
        ],
      },
      entities: [
        { name: "15 calendar days", type: "Date", context: "Invoice payment due window", paragraph_id: 1 },
        { name: "90 days prior", type: "Date", context: "Non-renewal cancellation deadline", paragraph_id: 2 },
        { name: "3 months fees", type: "Metric", context: "Maximum vendor liability cap", paragraph_id: 3 },
      ],
      argument_map: {
        thesis: "The MSA shifts financial, renewal, and operational data-loss risks heavily onto the Customer [P1, P2, P3].",
        supporting_claims: [
          "Unilateral API suspension after 30 days without notice creates outage risk [P1].",
          "90-day cancellation notice paired with 12% discretionary hikes locks in cost increases [P2].",
        ],
        counterarguments: [
          "Standard 1.5% late interest incentivizes timely invoice settlement [P1].",
        ],
        conclusion: "Negotiate a 12-month liability cap, data-breach carve-out, and 30-day renewal notice before signing [P2, P3].",
      },
      lens_data: {
        obligations: [
          "Pay undisputed invoices within 15 calendar days of receipt [P1].",
          "Submit written non-renewal notice at least 90 days before term expiration [P2].",
        ],
        deadlines: [
          "15 days: Standard invoice payment deadline [P1]",
          "30 days: Threshold for immediate API suspension [P1]",
          "90 days: Advance notice required to prevent 12-month auto-renewal [P2]",
        ],
        financial_terms: [
          "1.5% monthly late payment interest [P1]",
          "Up to 12% annual renewal fee increase at Provider's discretion [P2]",
          "Liability capped at trailing 3 months of fees paid [P3]",
        ],
        risky_clauses: [
          {
            clause_title: "Ultra-Low 3-Month Liability Cap Including Data Loss",
            severity: "High",
            summary: "Caps vendor liability at just 3 months of fees even when the vendor's own misconfiguration causes data loss.",
            exact_quote: "shall not exceed the total fees paid by Customer during the three (3) months immediately preceding the event",
            paragraph_id: 3,
            quote_verified: true,
          },
          {
            clause_title: "Immediate Suspension Without Notice",
            severity: "High",
            summary: "Allows abrupt production API cutoff after 30 days without a cure notice.",
            exact_quote: "reserves the right to suspend API access immediately without prior written notice if any balance remains unpaid",
            paragraph_id: 1,
            quote_verified: true,
          },
          {
            clause_title: "90-Day Auto-Renewal & 12% Escalator",
            severity: "Medium",
            summary: "Requires 3 months advance notice to avoid another full year plus a 12% price hike.",
            exact_quote: "at least ninety (90) days prior to the end of the then-current subscription period",
            paragraph_id: 2,
            quote_verified: true,
          },
        ],
      },
    },
  },
  {
    id: "sample-study",
    badge: "Study Companion",
    badgeColor: "emerald",
    title: "How Spaced Repetition & Active Recall Rewire Memory",
    subtitle: "Prerequisites, concept tree, self-test quiz & flashcards",
    lens: "study_companion",
    sourceLabel: "Sample: Cognitive Science Learning Guide",
    full_text:
      "Passive re-reading creates an illusion of competence because familiar text feels easy to process, yet it produces weak long-term retrieval pathways. In contrast, active recall—forcing the brain to reconstruct an answer from memory without looking at notes—strengthens synaptic consolidation across the hippocampus and neocortex.\n\n" +
      "When active recall is paired with spaced repetition—reviewing material at expanding intervals just before the forgetting curve drops steeply—retention rates over 60 days jump from roughly 25% to over 80%. Each successful retrieval effort resets the forgetting curve and flattens its decay slope.\n\n" +
      "To apply this system effectively, learners should break complex chapters into atomic question-answer prompts, test themselves before re-checking solutions, and prioritize missed cards in shorter review loops until mastery stabilizes.",
    summary: {
      summary:
        "Active recall outperforms passive re-reading by forcing memory reconstruction rather than relying on familiarity [P1]. Combining active recall with spaced repetition right before the forgetting curve drops boosts 60-day retention from ~25% to over 80% [P2], especially when material is broken into atomic Q&A prompts [P3].",
      sentiment: "Positive",
      tone: "Educational",
      vocabulary: [
        {
          term: "Illusion of Competence",
          definition: "Mistaking short-term familiarity during re-reading for durable long-term recall [P1].",
        },
        {
          term: "Forgetting Curve",
          definition: "The exponential rate at which newly learned information fades without timed review [P2].",
        },
      ],
      metrics: {
        original_words: 132,
        summary_words: 49,
        compression_ratio: 63,
        reading_time_sec: 15,
        readability_label: "General Public",
      },
      audit: {
        fact_percentage: 90,
        opinion_percentage: 10,
        bias_rating: "Objective",
        tone_indicators: ["Instructional", "Evidence-based"],
        missing_perspectives: ["Domain-specific exceptions like motor-skill practice"],
        claims: [
          {
            claim: "Spaced active recall raises 60-day retention from ~25% to over 80%.",
            status: "Supported",
            paragraph_id: 2,
            evidence_quote: "retention rates over 60 days jump from roughly 25% to over 80%",
          },
        ],
      },
      entities: [
        { name: "Hippocampus & Neocortex", type: "Organization", context: "Brain regions involved in synaptic consolidation", paragraph_id: 1 },
        { name: "25% to >80%", type: "Metric", context: "60-day retention improvement with spaced repetition", paragraph_id: 2 },
      ],
      argument_map: {
        thesis: "Pairing active recall with spaced repetition dramatically improves long-term retention compared to passive review [P1, P2].",
        supporting_claims: [
          "Reconstructing answers strengthens hippocampal-neocortical consolidation [P1].",
          "Timed reviews right before forgetting flattens memory decay to >80% retention at 60 days [P2].",
        ],
        counterarguments: [
          "Passive re-reading feels easier in the short term despite poor retention [P1].",
        ],
        conclusion: "Convert study material into atomic Q&A flashcards and loop missed items frequently [P3].",
      },
      lens_data: {
        prerequisites: [
          {
            concept: "Synaptic Consolidation",
            explanation: "The biological process by which short-term memories stabilize into long-term neural connections [P1].",
          },
          {
            concept: "Ebbinghaus Forgetting Curve",
            explanation: "A model showing how memory decays rapidly after learning unless interrupted by timely review [P2].",
          },
        ],
        concept_hierarchy: [
          {
            topic: "Retrieval Mechanics",
            subtopics: ["Active recall vs. passive familiarity", "Hippocampus-neocortex consolidation"],
          },
          {
            topic: "Scheduling & Execution",
            subtopics: ["Expanding review intervals", "Atomic Q&A prompt design"],
          },
        ],
        quiz_questions: [
          {
            question: "Why does passive re-reading often fail to produce durable memory?",
            options: [
              "It overloads the neocortex too quickly",
              "It creates an illusion of competence without strengthening retrieval pathways",
              "It prevents atomic prompt creation",
              "It permanently flattens the forgetting curve",
            ],
            correct_index: 1,
            explanation: "Familiar text feels easy to process, tricking learners into thinking they know it without building active retrieval pathways [P1].",
            paragraph_id: 1,
          },
          {
            question: "What 60-day retention rate does spaced active recall achieve according to the text?",
            options: ["About 25%", "Exactly 50%", "Over 80%", "100% after one review"],
            correct_index: 2,
            explanation: "Reviewing at expanding intervals lifts 60-day retention from ~25% to over 80% [P2].",
            paragraph_id: 2,
          },
        ],
        flashcards: [
          {
            front: "What is the 'illusion of competence'?",
            back: "Feeling confident because re-read material looks familiar, even though you cannot recall it unaided [P1].",
          },
          {
            front: "When is the optimal moment for a spaced repetition review?",
            back: "At expanding intervals just before the forgetting curve drops steeply [P2].",
          },
        ],
      },
    },
  },
];