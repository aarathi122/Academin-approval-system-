import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.preprocessing import StandardScaler
import joblib


class AcademicApprovalTrainer:
    def __init__(self):
        self.scaler = StandardScaler()
        self.classifier = RandomForestClassifier(n_estimators=100, random_state=42)
        self.regressor = RandomForestRegressor(n_estimators=100, random_state=42)

    def prepare_features(self, df):
        df = df.copy().fillna(0)

        df['Total_Students'] = df['InState'] + df['OutState'] + df['OutCountry']
        total = df['Total_Students'].replace(0, 1)

        df['Placement_Rate'] = df['Students Placed'] / total
        df['Diversity_Score'] = (df['OutState'] + df['OutCountry']) / total
        df['Research_Total'] = df['PhD Faculty'] + df['Research Output']

        return df[[
            'Female', 'InState', 'OutState', 'OutCountry',
            'EconBackward', 'SCSTOBC',
            'Students Placed', 'Median Salary',
            'PhD Faculty', 'Research Output',
            'Placement_Rate', 'Diversity_Score', 'Research_Total'
        ]]

    def create_labels(self, df):
        labels = []
        for _, row in df.iterrows():
            score = 0

            if row['Students Placed'] > df['Students Placed'].median():
                score += 1
            if row['Median Salary'] > df['Median Salary'].median():
                score += 1
            if (row['PhD Faculty'] + row['Research Output']) > (
                df['PhD Faculty'] + df['Research Output']
            ).median():
                score += 1

            if score >= 2:
                labels.append(2)  # Approved
            elif score == 1:
                labels.append(1)  # Provisional
            else:
                labels.append(0)  # Reject

        return labels

    def create_scores(self, df):
        scores = []
        for _, row in df.iterrows():
            score = (
                row['Students Placed'] * 0.3 +
                row['Median Salary'] * 0.2 +
                (row['PhD Faculty'] + row['Research Output']) * 0.3
            )
            scores.append(score)
        return scores

    def train(self, data_path="data.csv"):
        print("📊 Loading data...")
        df = pd.read_csv(data_path).fillna(0)

        print("⚙️ Preparing features...")
        X = self.prepare_features(df)

        print("🏷 Creating labels...")
        y = self.create_labels(df)

        print("📈 Creating scores...")
        scores = self.create_scores(df)

        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42
        )

        self.scaler.fit(X_train)
        X_train = self.scaler.transform(X_train)

        print("🌲 Training classifier...")
        self.classifier.fit(X_train, y_train)

        print("📊 Training regressor...")
        self.regressor.fit(X_train, scores[:len(X_train)])

        print("💾 Saving model...")
        joblib.dump({
            "classifier": self.classifier,
            "regressor": self.regressor,
            "scaler": self.scaler
        }, "model.pkl")

        print("✅ Training complete! Model saved as model.pkl")


if __name__ == "__main__":
    trainer = AcademicApprovalTrainer()
    trainer.train("data.csv")