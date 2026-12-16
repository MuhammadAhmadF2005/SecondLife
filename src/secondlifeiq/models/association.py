from __future__ import annotations

from itertools import combinations
from typing import Iterable

import pandas as pd


def discretize_features(
    frame: pd.DataFrame,
    columns: Iterable[str],
    *,
    bins: int = 3,
) -> pd.DataFrame:
    """Convert selected numeric columns into low/medium/high-style item names."""
    # Discretization only creates descriptive transaction labels; it does not imply
    # a natural threshold or battery-health category.
    transactions = pd.DataFrame(index=frame.index)
    for column in columns:
        if column not in frame.columns:
            raise ValueError(f"Unknown feature column: {column}")
        numeric = pd.to_numeric(frame[column], errors="coerce")
        if numeric.nunique(dropna=True) < 2:
            category = pd.Series("medium", index=frame.index, dtype="string")
        else:
            names = ["low", "medium", "high"][:bins]
            if bins == 2:
                names = ["low", "high"]
            category = pd.cut(
                numeric,
                bins=bins,
                labels=names,
                duplicates="drop",
                include_lowest=True,
            )
        transactions[column] = category.astype("string").fillna("missing").map(
            lambda value: f"{column}={value}"
        )
    return transactions


def mine_association_rules(
    transactions: pd.DataFrame,
    *,
    min_support: float = 0.1,
    min_confidence: float = 0.5,
) -> pd.DataFrame:
    """Mine small descriptive rules with support, confidence, and lift."""
    if transactions.empty:
        return pd.DataFrame(columns=["antecedent", "consequent", "support", "confidence", "lift"])

    itemsets = [
        {str(value) for value in row if pd.notna(value)}
        for row in transactions.to_numpy()
    ]
    row_count = len(itemsets)
    unique_items = sorted(set().union(*itemsets))

    support: dict[frozenset[str], float] = {}
    for size in (1, 2):
        for candidate in combinations(unique_items, size):
            itemset = frozenset(candidate)
            count = sum(itemset.issubset(items) for items in itemsets)
            if count / row_count >= min_support:
                support[itemset] = count / row_count

    rules = []
    for itemset, itemset_support in support.items():
        if len(itemset) < 2:
            continue
        items = tuple(sorted(itemset))
        for left_size in range(1, len(items)):
            for antecedent_items in combinations(items, left_size):
                antecedent = frozenset(antecedent_items)
                consequent = itemset.difference(antecedent)
                antecedent_support = support.get(antecedent)
                consequent_support = support.get(frozenset(consequent))
                if antecedent_support is None or consequent_support is None:
                    continue
                confidence = itemset_support / antecedent_support
                lift = confidence / consequent_support
                if confidence >= min_confidence:
                    rules.append(
                        {
                            "antecedent": tuple(sorted(antecedent)),
                            "consequent": tuple(sorted(consequent)),
                            "support": itemset_support,
                            "confidence": confidence,
                            "lift": lift,
                        }
                    )

    return pd.DataFrame(rules).sort_values(
        ["lift", "confidence", "support"],
        ascending=False,
    ).reset_index(drop=True)
