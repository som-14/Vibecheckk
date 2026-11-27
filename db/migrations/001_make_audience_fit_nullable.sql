-- Plain-English description: Migration to make audience_fit_score nullable in ViralityPredictions so videos uploaded without a target audience store NULL instead of a fabricated value.

ALTER TABLE ViralityPredictions ALTER COLUMN audience_fit_score DROP NOT NULL;
