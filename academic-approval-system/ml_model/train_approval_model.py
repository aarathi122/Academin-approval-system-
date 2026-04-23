import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.preprocessing import LabelEncoder, StandardScaler
import joblib
import json
from datetime import datetime

class AcademicApprovalModel:
    def __init__(self):
        self.classifier = None
        self.regressor = None
        self.label_encoders = {}
        self.scaler = StandardScaler()
        self.feature_names = None
        
    def generate_synthetic_data(self, n_samples=1000):
        """Generate synthetic academic document data"""
        np.random.seed(42)
        
        data = {
            'gpa': np.random.uniform(2.0, 4.0, n_samples),
            'years_of_experience': np.random.randint(0, 15, n_samples),
            'publications_count': np.random.poisson(2, n_samples),
            'certifications_count': np.random.poisson(3, n_samples),
            'document_completeness': np.random.uniform(0.5, 1.0, n_samples),
            'formatting_score': np.random.uniform(0.4, 1.0, n_samples),
            'achievements_count': np.random.poisson(4, n_samples),
            'recommendation_letters': np.random.randint(0, 5, n_samples),
            'research_projects': np.random.poisson(1.5, n_samples),
            'awards_count': np.random.poisson(1, n_samples),
            'extracurricular_score': np.random.uniform(0.3, 1.0, n_samples),
            'language_proficiency': np.random.uniform(0.5, 1.0, n_samples)
        }
        
        df = pd.DataFrame(data)
        
        # Calculate performance score based on weighted metrics
        df['performance_score'] = (
            df['gpa'] * 25 +  # GPA contributes up to 25 points
            df['publications_count'].clip(0, 10) * 3 +
            df['certifications_count'].clip(0, 10) * 2 +
            df['document_completeness'] * 15 +
            df['formatting_score'] * 10 +
            df['achievements_count'].clip(0, 10) * 2 +
            df['research_projects'].clip(0, 5) * 3 +
            df['awards_count'].clip(0, 5) * 2 +
            df['extracurricular_score'] * 10 +
            df['language_proficiency'] * 5
        )
        
        # Normalize to 0-100 range
        df['performance_score'] = (df['performance_score'] / df['performance_score'].max()) * 100
        
        # Add noise
        df['performance_score'] += np.random.normal(0, 3, n_samples)
        df['performance_score'] = df['performance_score'].clip(0, 100)
        
        # Determine approval status
        conditions = [
            df['performance_score'] >= 70,
            (df['performance_score'] >= 50) & (df['performance_score'] < 70),
            df['performance_score'] < 50
        ]
        choices = ['Approved', 'Pending Review', 'Rejected']
        df['approval_status'] = np.select(conditions, choices)
        
        # Calculate confidence
        df['confidence'] = np.random.uniform(0.7, 0.98, n_samples)
        
        # Generate recommendations based on weak areas
        df['recommendations'] = df.apply(self._generate_recommendations, axis=1)
        
        return df
    
    def _generate_recommendations(self, row):
        recommendations = []
        
        if row['gpa'] < 3.0:
            recommendations.append("Improve academic GPA through additional coursework")
        if row['publications_count'] < 2:
            recommendations.append("Increase research publications in peer-reviewed journals")
        if row['certifications_count'] < 3:
            recommendations.append("Obtain relevant professional certifications")
        if row['document_completeness'] < 0.7:
            recommendations.append("Ensure all required documents are submitted")
        if row['formatting_score'] < 0.6:
            recommendations.append("Improve document formatting and structure")
        if row['achievements_count'] < 3:
            recommendations.append("Highlight more academic and professional achievements")
        if row['research_projects'] < 1:
            recommendations.append("Participate in research projects or internships")
        if row['extracurricular_score'] < 0.5:
            recommendations.append("Enhance extracurricular involvement")
            
        if not recommendations:
            recommendations.append("Maintain current excellent performance standards")
            
        return recommendations[:5]  # Limit to top 5 recommendations
    
    def train(self, df):
        """Train the ML models"""
        # Prepare features
        feature_cols = [col for col in df.columns if col not in 
                       ['performance_score', 'approval_status', 'confidence', 'recommendations']]
        self.feature_names = feature_cols
        
        X = df[feature_cols].values
        y_class = df['approval_status'].values
        y_reg = df['performance_score'].values
        
        # Encode categorical target
        le = LabelEncoder()
        y_class_encoded = le.fit_transform(y_class)
        self.label_encoders['approval_status'] = le
        
        # Scale features
        X_scaled = self.scaler.fit_transform(X)
        
        # Split data
        X_train, X_test, y_train_class, y_test_class = train_test_split(
            X_scaled, y_class_encoded, test_size=0.2, random_state=42
        )
        _, _, y_train_reg, y_test_reg = train_test_split(
            X_scaled, y_reg, test_size=0.2, random_state=42
        )
        
        # Train classifier
        self.classifier = RandomForestClassifier(
            n_estimators=100,
            max_depth=10,
            random_state=42,
            class_weight='balanced'
        )
        self.classifier.fit(X_train, y_train_class)
        
        # Train regressor
        self.regressor = RandomForestRegressor(
            n_estimators=100,
            max_depth=10,
            random_state=42
        )
        self.regressor.fit(X_train, y_train_reg)
        
        # Calculate accuracy
        class_accuracy = self.classifier.score(X_test, y_test_class)
        reg_score = self.regressor.score(X_test, y_test_reg)
        
        print(f"✅ Model training complete!")
        print(f"   Classification Accuracy: {class_accuracy:.2%}")
        print(f"   Regression R² Score: {reg_score:.2%}")
        
        return {
            'classification_accuracy': class_accuracy,
            'regression_score': reg_score,
            'feature_importance': dict(zip(self.feature_names, self.regressor.feature_importances_))
        }
    
    def predict(self, features_dict):
        """Make predictions on new data"""
        # Prepare features
        features = np.array([[features_dict.get(f, 0) for f in self.feature_names]])
        features_scaled = self.scaler.transform(features)
        
        # Predict
        class_pred = self.classifier.predict(features_scaled)[0]
        score_pred = self.regressor.predict(features_scaled)[0]
        
        # Get probabilities
        class_probs = self.classifier.predict_proba(features_scaled)[0]
        confidence = max(class_probs)
        
        # Decode status
        status = self.label_encoders['approval_status'].inverse_transform([class_pred])[0]
        
        # Generate recommendations
        recommendations = self._generate_recommendations_from_prediction(features_dict, score_pred)
        
        return {
            'performance_score': float(score_pred),
            'approval_status': status,
            'confidence': float(confidence),
            'recommendations': recommendations,
            'analysis_timestamp': datetime.now().isoformat()
        }
    
    def _generate_recommendations_from_prediction(self, features, score):
        """Generate personalized recommendations based on prediction"""
        recommendations = []
        
        if features.get('gpa', 0) < 3.0:
            recommendations.append("📚 **Enhance Academic Performance**: Consider taking additional courses or retaking classes to improve your GPA")
        if features.get('publications_count', 0) < 2:
            recommendations.append("📝 **Boost Research Output**: Aim to publish in student journals or present at conferences")
        if features.get('certifications_count', 0) < 3:
            recommendations.append("🎓 **Add Professional Certifications**: Online courses with certificates (Coursera, edX) can strengthen your profile")
        if features.get('document_completeness', 0) < 0.7:
            recommendations.append("📄 **Complete Documentation**: Ensure all transcripts, letters, and forms are properly submitted")
        if features.get('research_projects', 0) < 1:
            recommendations.append("🔬 **Gain Research Experience**: Join faculty research projects or apply for research assistant positions")
        if features.get('achievements_count', 0) < 3:
            recommendations.append("🏆 **Highlight Achievements**: Document all awards, honors, and recognitions received")
        if features.get('extracurricular_score', 0) < 0.5:
            recommendations.append("⚡ **Increase Involvement**: Join student organizations or volunteer for leadership roles")
            
        if score < 50:
            recommendations.append("⚠️ **Priority Action**: Focus on the recommendations above as they significantly impact your score")
        elif score < 70:
            recommendations.append("📈 **Moderate Improvement**: Implementing 2-3 recommendations could boost your score by 10-15 points")
        else:
            recommendations.append("🌟 **Excellent Work**: Maintain your current standards and consider mentoring others")
            
        return recommendations[:5]
    
    def save_models(self, path_prefix='academic_model'):
        """Save trained models"""
        joblib.dump(self.classifier, f'{path_prefix}_classifier.pkl')
        joblib.dump(self.regressor, f'{path_prefix}_regressor.pkl')
        joblib.dump(self.scaler, f'{path_prefix}_scaler.pkl')
        joblib.dump(self.label_encoders, f'{path_prefix}_encoders.pkl')
        joblib.dump(self.feature_names, f'{path_prefix}_features.pkl')
        print(f"💾 Models saved with prefix: {path_prefix}")
        
    def load_models(self, path_prefix='academic_model'):
        """Load trained models"""
        self.classifier = joblib.load(f'{path_prefix}_classifier.pkl')
        self.regressor = joblib.load(f'{path_prefix}_regressor.pkl')
        self.scaler = joblib.load(f'{path_prefix}_scaler.pkl')
        self.label_encoders = joblib.load(f'{path_prefix}_encoders.pkl')
        self.feature_names = joblib.load(f'{path_prefix}_features.pkl')
        print(f"📂 Models loaded from prefix: {path_prefix}")

if __name__ == "__main__":
    print("🚀 Training Academic Approval Model...")
    
    # Initialize and train model
    model = AcademicApprovalModel()
    df = model.generate_synthetic_data(2000)
    metrics = model.train(df)
    
    # Save models
    model.save_models()
    
    # Test prediction
    test_sample = {
        'gpa': 3.5,
        'years_of_experience': 2,
        'publications_count': 1,
        'certifications_count': 3,
        'document_completeness': 0.85,
        'formatting_score': 0.9,
        'achievements_count': 4,
        'recommendation_letters': 2,
        'research_projects': 1,
        'awards_count': 1,
        'extracurricular_score': 0.7,
        'language_proficiency': 0.9
    }
    
    prediction = model.predict(test_sample)
    print("\n📊 Sample Prediction:")
    print(json.dumps(prediction, indent=2))