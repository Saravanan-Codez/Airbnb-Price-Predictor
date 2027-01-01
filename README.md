# Airbnb Price Predictor

## Project Overview

**Airbnb Price Predictor** is a machine learning project aimed at predicting New York City (NYC) Airbnb listing prices using **Linear Regression**. By analyzing listing attributes such as neighborhood, room type, availability, and host/review characteristics, the project seeks to build a clear, interpretable baseline pricing model.

> **Status:** Currently under development (project initialization phase).

---

## Problem Statement

Pricing an Airbnb listing accurately in a diverse market like New York City is challenging for both hosts and travelers. Listing prices vary significantly across boroughs, neighborhoods, property/room types, and seasonal availability. Without a data-driven pricing baseline, hosts risk underpricing their properties or overpricing them and losing bookings.

This project addresses that problem by modeling NYC Airbnb listing prices from historical listing features using Linear Regression.

---

## Project Objectives

- Establish a clean, modular, and reproducible machine learning project structure.
- Perform Exploratory Data Analysis (EDA) on NYC Airbnb listing data to understand feature distributions, correlations, and outliers.
- Clean, preprocess, and engineer relevant features for regression modeling.
- Train and evaluate a Linear Regression model to predict listing prices.
- Document methodology, findings, and visualizations clearly.

---

## Technology Stack

- **Language:** Python 3.14
- **Data Manipulation & Analysis:** `pandas`, `numpy`, `scipy`
- **Data Visualization:** `matplotlib`, `seaborn`
- **Machine Learning:** `scikit-learn`
- **Interactive Development:** `jupyter`, `ipykernel`

---

## Planned Machine Learning Workflow

1. **Data Collection & Inspection:** Load raw NYC Airbnb dataset into `data/raw/` and inspect schema, missing values, and data types.
2. **Exploratory Data Analysis (EDA):** Analyze price distributions, geographic patterns, room types, and feature relationships; store plots in `visualizations/`.
3. **Data Cleaning & Preprocessing:** Handle missing values, filter outliers/invalid entries, encode categorical features, and scale numerical features; save processed datasets to `data/processed/`.
4. **Feature Selection & Engineering:** Identify predictive features and address multicollinearity where needed.
5. **Model Training:** Train a Linear Regression model using `scikit-learn` via modular scripts in `src/`.
6. **Model Evaluation:** Evaluate regression performance using standard metrics (e.g., MAE, RMSE, $R^2$) and residual diagnostics.
7. **Artifact Saving & Reporting:** Save trained model artifacts in `models/` and document results in `reports/` and `docs/`.

---

## Repository Structure

```text
Airbnb-Price-Predictor/
│
├── data/
│   ├── raw/              # Raw, immutable datasets (git-ignored)
│   └── processed/        # Cleaned and transformed datasets (git-ignored)
│
├── notebooks/            # Jupyter notebooks for EDA and experimentation
├── src/                  # Modular Python source code
├── visualizations/       # Generated charts and EDA/evaluation plots
├── models/               # Serialized trained model files (git-ignored)
├── reports/              # Project reports and summaries
├── docs/                 # Additional project documentation
│
├── README.md             # Project documentation
├── requirements.txt      # Python package dependencies
└── .gitignore            # Git exclusion rules
```

---

## Installation Instructions

### Prerequisites

- Python 3.x installed on your system
- Git

### Setup (Windows PowerShell)

1. **Clone or navigate to the project directory:**

   ```powershell
   cd Airbnb-Price-Predictor
   ```

2. **Create a local virtual environment:**

   ```powershell
   python -m venv .venv
   ```

3. **Activate the virtual environment:**

   ```powershell
   .\.venv\Scripts\Activate.ps1
   ```

   > If PowerShell blocks script execution for the current session, allow local scripts for the current user or process:
   > ```powershell
   > Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
   > ```

4. **Upgrade `pip` and install dependencies:**

   ```powershell
   python -m pip install --upgrade pip
   pip install -r requirements.txt
   ```

---

## Project Status

**Under Development** — Repository structure, virtual environment, and dependency configuration are initialized. Dataset acquisition, exploratory data analysis, preprocessing, and Linear Regression modeling are upcoming.
