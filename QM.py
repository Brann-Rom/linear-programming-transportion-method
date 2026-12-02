import numpy as np

# ==========================================
# NORTH-WEST CORNER METHOD
# ==========================================

def northwest_corner(supply, demand):

    supply = supply.copy()
    demand = demand.copy()

    rows = len(supply)
    cols = len(demand)

    allocation = np.zeros((rows, cols))

    i = 0
    j = 0

    while i < rows and j < cols:

        quantity = min(supply[i], demand[j])

        allocation[i][j] = quantity

        supply[i] -= quantity
        demand[j] -= quantity

        if supply[i] == 0 and demand[j] == 0:
            i += 1
            j += 1

        elif supply[i] == 0:
            i += 1

        else:
            j += 1

    return allocation


# ==========================================
# TOTAL COST
# ==========================================

def calculate_cost(costs, allocation):

    total = 0

    rows, cols = allocation.shape

    for i in range(rows):
        for j in range(cols):
            total += allocation[i][j] * costs[i][j]

    return total


# ==========================================
# BASIC CELLS
# ==========================================

def get_basic_cells(allocation):

    basic_cells = []

    rows, cols = allocation.shape

    for i in range(rows):
        for j in range(cols):

            if allocation[i][j] > 0:
                basic_cells.append((i, j))

    return basic_cells


# ==========================================
# U AND V VALUES
# ==========================================

def calculate_uv(costs, allocation):

    rows, cols = allocation.shape

    U = [None] * rows
    V = [None] * cols

    U[0] = 0

    basic_cells = get_basic_cells(allocation)

    changed = True

    while changed:

        changed = False

        for i, j in basic_cells:

            if U[i] is not None and V[j] is None:

                V[j] = costs[i][j] - U[i]
                changed = True

            elif V[j] is not None and U[i] is None:

                U[i] = costs[i][j] - V[j]
                changed = True

    U = np.array([0 if x is None else x for x in U])
    V = np.array([0 if x is None else x for x in V])

    return U, V


# ==========================================
# DELTA VALUES (0 INSTEAD OF NaN)
# ==========================================

def calculate_delta(costs, allocation, U, V):

    rows, cols = allocation.shape

    delta = np.zeros((rows, cols))

    for i in range(rows):
        for j in range(cols):

            if allocation[i][j] == 0:

                delta[i][j] = (
                    costs[i][j]
                    - (U[i] + V[j])
                )

            else:

                delta[i][j] = 0

    return delta


# ==========================================
# INPUT SECTION
# ==========================================

print("\nTRANSPORTATION PROBLEM SOLVER")
print("North-West Corner Method + MODI Test")

costs = []

print("\nEnter Cost Matrix:")

for i in range(3):

    row = list(
        map(
            float,
            input(
                f"Supply {i + 1} Costs (4 values): "
            ).split()
        )
    )

    while len(row) != 4:

        print("Please enter exactly 4 values.")

        row = list(
            map(
                float,
                input(
                    f"Supply {i + 1} Costs (4 values): "
                ).split()
            )
        )

    costs.append(row)

costs = np.array(costs)

# ==========================================
# SUPPLY INPUT
# ==========================================

supply = list(
    map(
        float,
        input(
            "\nEnter 3 Supply Values: "
        ).split()
    )
)

while len(supply) != 3:

    print("Please enter exactly 3 values.")

    supply = list(
        map(
            float,
            input(
                "Enter 3 Supply Values: "
            ).split()
        )
    )

# ==========================================
# DEMAND INPUT
# ==========================================

demand = list(
    map(
        float,
        input(
            "Enter 4 Demand Values: "
        ).split()
    )
)

while len(demand) != 4:

    print("Please enter exactly 4 values.")

    demand = list(
        map(
            float,
            input(
                "Enter 4 Demand Values: "
            ).split()
        )
    )

# ==========================================
# BALANCE CHECK
# ==========================================

costs_balanced = costs.copy()

total_supply = sum(supply)
total_demand = sum(demand)

if total_supply > total_demand:

    difference = total_supply - total_demand

    print("\nUNBALANCED PROBLEM")
    print("Dummy Demand Added:", difference)

    demand.append(difference)

    dummy_column = np.zeros((len(supply), 1))

    costs_balanced = np.hstack(
        (
            costs_balanced,
            dummy_column
        )
    )

elif total_demand > total_supply:

    difference = total_demand - total_supply

    print("\nUNBALANCED PROBLEM")
    print("Dummy Supply Added:", difference)

    supply.append(difference)

    dummy_row = np.zeros((1, len(demand)))

    costs_balanced = np.vstack(
        (
            costs_balanced,
            dummy_row
        )
    )

else:

    print("\nBALANCED PROBLEM")

supply = np.array(supply, dtype=float)
demand = np.array(demand, dtype=float)

# ==========================================
# NORTH-WEST METHOD
# ==========================================

allocation = northwest_corner(
    supply,
    demand
)

nw_cost = calculate_cost(
    costs_balanced,
    allocation
)

# ==========================================
# MODI VALUES
# ==========================================

U, V = calculate_uv(
    costs_balanced,
    allocation
)

delta = calculate_delta(
    costs_balanced,
    allocation,
    U,
    V
)

# Find minimum delta using ONLY non-basic cells

non_basic_deltas = []

for i in range(allocation.shape[0]):
    for j in range(allocation.shape[1]):

        if allocation[i][j] == 0:
            non_basic_deltas.append(delta[i][j])

minimum_delta = min(non_basic_deltas)

# ==========================================
# OUTPUT
# ==========================================

print("\nNORTH-WEST CORNER METHOD")

print("\nAllocation Matrix:")
print(allocation)

print("\nTransportation Cost Calculation:")

terms = []

rows, cols = allocation.shape

for i in range(rows):
    for j in range(cols):

        if allocation[i][j] > 0:

            quantity = allocation[i][j]
            unit_cost = costs_balanced[i][j]

            terms.append(
                f"({quantity:.0f} × {unit_cost:.0f})"
            )

print(" + ".join(terms))
print("=", nw_cost)

print("\nNorth-West Cost:")
print(nw_cost)

print("\nMODI CALCULATIONS")

print("\nU Values:")
print(U)

print("\nV Values:")
print(V)

print("\nDelta Matrix:")
print(delta)

print("\nMost Negative Delta:")
print(minimum_delta)

print("\nOPTIMALITY TEST")

if minimum_delta >= 0:

    print("North-West Corner Solution IS OPTIMAL.")

else:

    print("North-West Corner Solution IS NOT OPTIMAL.")
    print("A negative Delta value exists.")
    print("A better transportation plan can still be found.")

print("\nNorth-West Cost:", nw_cost)