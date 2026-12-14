# Azhora documentation

The repository contains multiple playable programs and years of notes. Start with the route you intend to change. The current menu and save rules come from the source on this branch. Older design documents describe their own point in development.

## Current game

| Question | Read first |
| --- | --- |
| How do I play the public Story or Explore? | [Project overview](../README.md) and [short demo](portfolio-demo.md) |
| Which file owns a change? | [Launch, campaign and save paths](architecture/runtime.md) |
| How do the independent campaign and its experiments work? | [Lizeem scenarios and checks](architecture/lizeem-simulation.md) and [elapsed time](shared-clock-opening.md) |
| How is the 3D world organized? | [Source guide](architecture/README.md), [exploration](architecture/exploration.md) and [mobile input](architecture/exploration-mobile.md) |
| What does the original adventure do? | [Solis walkthrough](architecture/chapter-one-walkthrough.md) and [adventure checkpoints](../README.md#adventure-checkpoints) |

## Releases and history

- [Preparation](portfolio-preparation.md), [release review](portfolio-release-review.md) and [Night Elf integration review](portfolio-integration-review.md) describe specific candidate builds. A historical asset hash does not identify a subsequent deployment.
- [Reorganization notes](architecture/reorganization.md), [source index](architecture/source-index.md) and [move manifest](architecture/source-moves.json) record the earlier folder migration. Use the checked-out tree for newer modules.
- [Chapter One testing](chapter-one-testing.md) and [stability notes](chapter-one-stability.md) refer to earlier adventure work. The public launcher calls the Lizeemi War Chapter 1.

## Design and reference

- [Campaign design](campaign-design.md), [opening design](campaign-opening-design.md), [Yunethre](yunethre-campaign-design.md) and [Chapter 3 proposal](chapter-3-autumn-proposal.md) give design context. Check implemented behavior and tests before relying on a proposed feature.
- [Hearthfall](architecture/hearthfall-sandbox.md) is a separate sandbox. The [region briefs](region-briefs/), [regional reviews](region-reviews/) and [character notes](character-looks/) support content work.
- The remaining topic notes and plans retain their existing paths so links from older project records still work.
