import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.preprocessing import StandardScaler
from sklearn.impute import SimpleImputer
from sklearn.metrics import accuracy_score, r2_score
import joblib
from flask import Flask, request, jsonify
from flask_cors import CORS
import warnings

warnings.filterwarnings('ignore')

app = Flask(__name__)
CORS(app)


class AcademicApprovalModel:
    def __init__(self):
        self.classifier = None
        self.performance_scorer = None
        self.scaler = StandardScaler()
        self.imputer = SimpleImputer(strategy='median')
        self.feature_importance = None
        self.feature_columns = None

    def prepare_features(self, df):
        base_features = [
            'Female', 'InState', 'OutState', 'OutCountry',
            'EconBackward', 'SCSTOBC', 'Students Placed',
            'Median Salary', 'PhD Faculty', 'Research Output'
        ]

        df_copy = df.copy()

        for col in base_features:
            if col in df_copy.columns:
                df_copy[col] = df_copy[col].fillna(0)

        df_copy['Total_Students'] = df_copy['InState'] + df_copy['OutState'] + df_copy['OutCountry']
        total_students_safe = df_copy['Total_Students'].replace(0, 1)

        df_copy['Diversity_Score'] = (df_copy['OutState'] + df_copy['OutCountry']) / total_students_safe
        df_copy['Placement_Rate'] = df_copy['Students Placed'] / total_students_safe

        df_copy['Total_Research_Output'] = df_copy['PhD Faculty'] + df_copy['Research Output']
        df_copy['Research_Intensity'] = df_copy['Total_Research_Output'] / total_students_safe * 1000

        df_copy['PhD_Faculty_Ratio'] = df_copy['PhD Faculty'] / total_students_safe * 100
        df_copy['Research_Output_Ratio'] = df_copy['Research Output'] / total_students_safe

        df_copy['Salary_Per_Student'] = df_copy['Median Salary'] / (df_copy['Students Placed'] + 1)
        df_copy['Female_Ratio'] = df_copy['Female'] / total_students_safe
        df_copy['Econ_Backward_Ratio'] = df_copy['EconBackward'] / total_students_safe
        df_copy['SCSTOBC_Ratio'] = df_copy['SCSTOBC'] / total_students_safe

        df_copy = df_copy.replace([np.inf, -np.inf], 0).fillna(0)

        all_features = base_features + [
            'Total_Students', 'Diversity_Score', 'Placement_Rate',
            'Total_Research_Output', 'Research_Intensity', 'PhD_Faculty_Ratio',
            'Research_Output_Ratio', 'Salary_Per_Student', 'Female_Ratio',
            'Econ_Backward_Ratio', 'SCSTOBC_Ratio'
        ]

        self.feature_columns = all_features
        return df_copy[all_features]

    def create_approval_labels(self, df):
        labels = []

        for _, row in df.iterrows():
            score = 0
            total_students = row['InState'] + row['OutState'] + row['OutCountry'] or 1

            # Placement
            if row['Students Placed'] > df['Students Placed'].quantile(0.75):
                score += 3
            elif row['Students Placed'] > df['Students Placed'].median():
                score += 2
            elif row['Students Placed'] > df['Students Placed'].quantile(0.25):
                score += 1

            # Salary
            if row['Median Salary'] > df['Median Salary'].quantile(0.75):
                score += 3
            elif row['Median Salary'] > df['Median Salary'].median():
                score += 2
            elif row['Median Salary'] > df['Median Salary'].quantile(0.25):
                score += 1

            # Research
            total_research = row['PhD Faculty'] + row['Research Output']
            combined_research = df['PhD Faculty'] + df['Research Output']

            if total_research > combined_research.quantile(0.75):
                score += 3
            elif total_research > combined_research.median():
                score += 2
            elif total_research > combined_research.quantile(0.25):
                score += 1

            # Diversity
            diversity = (row['OutState'] + row['OutCountry']) / total_students
            if diversity > 0.3:
                score += 2
            elif diversity > 0.15:
                score += 1

            if score >= 8:
                labels.append(2)
            elif score >= 5:
                labels.append(1)
            else:
                labels.append(0)

        return labels

    def calculate_performance_scores(self, df):
        scores = []

        for _, row in df.iterrows():
            placement = min(100, row['Students Placed'] / (df['Students Placed'].max() + 1) * 100)
            salary = min(100, row['Median Salary'] / (df['Median Salary'].max() + 1) * 100)

            total_research = row['PhD Faculty'] + row['Research Output']
            max_research = (df['PhD Faculty'] + df['Research Output']).max()
            research = min(100, total_research / (max_research + 1) * 100)

            total_students = row['InState'] + row['OutState'] + row['OutCountry'] or 1

            diversity = (row['OutState'] + row['OutCountry']) / total_students * 100
            female = row['Female'] / total_students * 100
            inclusion = (row['EconBackward'] + row['SCSTOBC']) / total_students * 100

            score = (
                placement * 0.30 +
                salary * 0.20 +
                research * 0.30 +
                diversity * 0.10 +
                female * 0.05 +
                inclusion * 0.05
            )

            scores.append(score)

        return scores

    def train(self, data_path='data.csv'):
        df = pd.read_csv(data_path).fillna(0)

        X = self.prepare_features(df)
        y = self.create_approval_labels(df)
        perf = self.calculate_performance_scores(df)

        X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2)

        self.scaler.fit(X_train)
        X_train = self.scaler.transform(X_train)
        X_test = self.scaler.transform(X_test)

        self.classifier = RandomForestClassifier()
        self.classifier.fit(X_train, y_train)

        self.performance_scorer = RandomForestRegressor()
        self.performance_scorer.fit(X_train, perf[:len(X_train)])

        print("✅ Model trained")

    def predict(self, data):
        df = pd.DataFrame([data]).fillna(0)
        X = self.prepare_features(df)
        X = self.scaler.transform(X)

        cls = self.classifier.predict(X)[0]
        prob = max(self.classifier.predict_proba(X)[0])
        perf = self.performance_scorer.predict(X)[0]

        status = {0: "❌ Rejected", 1: "⚠️ Provisional", 2: "✅ Approved"}

        return {
            "approval_status": status[cls],
            "confidence": float(prob),
            "performance_score": float(perf)
        }


# Initialize
model = AcademicApprovalModel()
model.train('data.csv')


@app.route('/api/predict', methods=['POST'])
def predict():
    data = request.json
    return jsonify(model.predict(data))


@app.route('/api/health')
def health():
    return jsonify({"status": "ok"})


if __name__ == "__main__":
    app.run(debug=True)