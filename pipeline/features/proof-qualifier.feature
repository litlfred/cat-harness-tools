# pipeline/proof-qualifier.ts says on a proof's heading whether its Markdown is only a sketch and
# whether the result's Lean has no sorry (owner, 2026-12-18; worded so since 2027-01-01). Each Scenario names the test that executes it.
Feature: Proof (sketch) and Proof (in Lean, no sorry) headings

  @test:pipeline/proof-qualifier.test.ts::proofQualifier::no_sorry_means_recorded_as_sorry-free
  Scenario: No sorry means recorded as sorry-free
    Then a Lean reference with validation "leanok" or sorryFree true has no sorry
    And validated, axioms_only, stub, not_checked and a missing reference are not

  @test:pipeline/proof-qualifier.test.ts::proofQualifier::a_proof_is_qualified_by_its_sketch_flag_and_by_its_own_or_its_result's_Lean
  Scenario: A proof is qualified by its sketch flag and by its own or its result's Lean
    Given a theorem thm:ok built sorry-free and a theorem thm:stub that is a stub
    Then a proof of thm:ok is "in Lean, no sorry" and a sketch proof of thm:stub is "sketch"
    And a sketch proof with its own sorry-free Lean is both, headed "Proof (sketch; in Lean, no sorry)"
    And a proof with no lookup, and any block that is not a proof, carries no qualifier

  @test:pipeline/proof-qualifier.test.ts::proofQualifier::the_Markdown_and_LaTeX_renders_print_the_qualified_heading
  Scenario: The Markdown and LaTeX renders print the qualified heading
    When a section holding both theorems and their proofs is rendered to Markdown
    Then the proofs are headed "Proof (in Lean, no sorry)" and "Proof (sketch)"
    And in LaTeX a sketch proof opens \begin{proof}[{Proof (sketch): <title>}]
    And an unqualified proof opens \begin{proof} as before
