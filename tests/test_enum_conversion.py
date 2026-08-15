"""Test enum string conversion"""
from app.models.models import ProductivityClassification

# Test string conversion
prod = ProductivityClassification.PRODUCTIVE
print(f"Enum value: {prod}")
print(f"str(Enum): {str(prod)}")
print(f"Enum name: {prod.name}")
print(f"Enum value: {prod.value}")

# Test all productivity types
for p in ProductivityClassification:
    print(f"{p.name}: str={str(p)}, value={p.value}")
