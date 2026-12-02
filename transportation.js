(function () {
    "use strict";

    var TOLERANCE = 1e-9;

    // ==========================================
    // NORTH-WEST CORNER METHOD
    // ==========================================

    function northwest_corner(supply, demand) {
        var remainingSupply = supply.slice();
        var remainingDemand = demand.slice();
        var rows = supply.length;
        var cols = demand.length;
        var allocation = createMatrix(rows, cols, 0);
        var i = 0;
        var j = 0;
        var quantity;
        var scale = Math.max(1, sum(supply), sum(demand));
        var tolerance = TOLERANCE * scale;

        while (i < rows && j < cols) {
            quantity = Math.min(remainingSupply[i], remainingDemand[j]);
            if (quantity < 0 && Math.abs(quantity) <= tolerance) {
                quantity = 0;
            }
            allocation[i][j] = quantity;
            remainingSupply[i] -= quantity;
            remainingDemand[j] -= quantity;

            if (Math.abs(remainingSupply[i]) <= tolerance) {
                remainingSupply[i] = 0;
            }
            if (Math.abs(remainingDemand[j]) <= tolerance) {
                remainingDemand[j] = 0;
            }

            if (remainingSupply[i] === 0 && remainingDemand[j] === 0) {
                i += 1;
                j += 1;
            } else if (remainingSupply[i] === 0) {
                i += 1;
            } else {
                j += 1;
            }
        }

        return allocation;
    }

    // ==========================================
    // TOTAL COST
    // ==========================================

    function calculate_cost(costs, allocation) {
        var total = 0;
        var i;
        var j;

        for (i = 0; i < allocation.length; i += 1) {
            for (j = 0; j < allocation[i].length; j += 1) {
                total += allocation[i][j] * costs[i][j];
            }
        }

        if (!isFinite(total)) {
            throw new Error("The transportation cost exceeds the supported numeric range.");
        }
        return total;
    }

    // ==========================================
    // BASIC CELLS
    // ==========================================

    function get_basic_cells(allocation, basic) {
        var cells = [];
        var rows = basic ? basic.length : allocation.length;
        var i;
        var j;

        for (i = 0; i < rows; i += 1) {
            for (j = 0; j < (basic ? basic[i].length : allocation[i].length); j += 1) {
                if (basic ? basic[i][j] : allocation[i][j] > 0) {
                    cells.push([i, j]);
                }
            }
        }

        return cells;
    }

    function complete_basis(allocation) {
        var rows = allocation.length;
        var cols = allocation[0].length;
        var basic = createMatrix(rows, cols, false);
        var parent = [];
        var rank = [];
        var i;
        var j;
        var cell;

        for (i = 0; i < rows + cols; i += 1) {
            parent[i] = i;
            rank[i] = 0;
        }

        function find(vertex) {
            if (parent[vertex] !== vertex) {
                parent[vertex] = find(parent[vertex]);
            }
            return parent[vertex];
        }

        function join(first, second) {
            var firstRoot = find(first);
            var secondRoot = find(second);
            if (firstRoot === secondRoot) {
                return false;
            }
            if (rank[firstRoot] < rank[secondRoot]) {
                parent[firstRoot] = secondRoot;
            } else if (rank[firstRoot] > rank[secondRoot]) {
                parent[secondRoot] = firstRoot;
            } else {
                parent[secondRoot] = firstRoot;
                rank[firstRoot] += 1;
            }
            return true;
        }

        // Keep every positive allocation as a basic cell.
        for (i = 0; i < rows; i += 1) {
            for (j = 0; j < cols; j += 1) {
                if (allocation[i][j] > 0) {
                    if (!join(i, rows + j)) {
                        throw new Error("The initial allocation contains a cycle.");
                    }
                    basic[i][j] = true;
                }
            }
        }

        // Add zero-allocation cells only when they connect separate components.
        for (i = 0; i < rows; i += 1) {
            for (j = 0; j < cols; j += 1) {
                if (!basic[i][j] && join(i, rows + j)) {
                    basic[i][j] = true;
                }
            }
        }

        cell = get_basic_cells(allocation, basic);
        if (cell.length !== rows + cols - 1) {
            throw new Error("Could not construct a complete transportation basis.");
        }
        return basic;
    }

    function validate_basis(basic) {
        var rows = basic.length;
        var cols = basic[0].length;
        var parent = [];
        var count = 0;
        var i;
        var j;
        var rowRoot;
        var colRoot;

        for (i = 0; i < rows + cols; i += 1) {
            parent[i] = i;
        }

        function find(vertex) {
            while (parent[vertex] !== vertex) {
                parent[vertex] = parent[parent[vertex]];
                vertex = parent[vertex];
            }
            return vertex;
        }

        for (i = 0; i < rows; i += 1) {
            for (j = 0; j < cols; j += 1) {
                if (basic[i][j]) {
                    count += 1;
                    rowRoot = find(i);
                    colRoot = find(rows + j);
                    if (rowRoot === colRoot) {
                        throw new Error("The transportation basis contains a cycle.");
                    }
                    parent[rowRoot] = colRoot;
                }
            }
        }

        if (count !== rows + cols - 1) {
            throw new Error("The transportation basis is incomplete.");
        }

        rowRoot = find(0);
        for (i = 1; i < rows + cols; i += 1) {
            if (find(i) !== rowRoot) {
                throw new Error("The transportation basis is disconnected.");
            }
        }
    }

    // ==========================================
    // U AND V VALUES
    // ==========================================

    function calculate_uv(costs, basic) {
        var rows = costs.length;
        var cols = costs[0].length;
        var U = new Array(rows);
        var V = new Array(cols);
        var changed = true;
        var i;
        var j;

        validate_basis(basic);
        for (i = 0; i < rows; i += 1) {
            U[i] = null;
        }
        for (j = 0; j < cols; j += 1) {
            V[j] = null;
        }
        U[0] = 0;

        while (changed) {
            changed = false;
            for (i = 0; i < rows; i += 1) {
                for (j = 0; j < cols; j += 1) {
                    if (!basic[i][j]) {
                        continue;
                    }
                    if (U[i] !== null && V[j] === null) {
                        V[j] = costs[i][j] - U[i];
                        changed = true;
                    } else if (V[j] !== null && U[i] === null) {
                        U[i] = costs[i][j] - V[j];
                        changed = true;
                    }
                }
            }
        }

        for (i = 0; i < rows; i += 1) {
            if (U[i] === null) {
                throw new Error("Could not determine every U potential from the current basis.");
            }
        }
        for (j = 0; j < cols; j += 1) {
            if (V[j] === null) {
                throw new Error("Could not determine every V potential from the current basis.");
            }
        }

        return { U: U, V: V };
    }

    // ==========================================
    // DELTA VALUES
    // ==========================================

    function calculate_delta(costs, basic, U, V) {
        var rows = costs.length;
        var cols = costs[0].length;
        var delta = createMatrix(rows, cols, null);
        var i;
        var j;

        for (i = 0; i < rows; i += 1) {
            for (j = 0; j < cols; j += 1) {
                if (!basic[i][j]) {
                    delta[i][j] = costs[i][j] - (U[i] + V[j]);
                }
            }
        }
        return delta;
    }

    // ==========================================
    // MODI OPTIMIZATION
    // ==========================================

    function find_closed_loop(basic, entering) {
        var rows = basic.length;
        var cols = basic[0].length;
        var start = rows + entering[1];
        var target = entering[0];
        var adjacency = [];
        var previous = [];
        var previousCell = [];
        var queue = [start];
        var visited = [];
        var head = 0;
        var i;
        var j;
        var neighbor;
        var path = [];
        var vertex;
        var loop;

        for (i = 0; i < rows + cols; i += 1) {
            adjacency[i] = [];
            visited[i] = false;
            previous[i] = null;
            previousCell[i] = null;
        }

        for (i = 0; i < rows; i += 1) {
            for (j = 0; j < cols; j += 1) {
                if (basic[i][j]) {
                    adjacency[i].push({ vertex: rows + j, cell: [i, j] });
                    adjacency[rows + j].push({ vertex: i, cell: [i, j] });
                }
            }
        }

        visited[start] = true;
        while (head < queue.length && !visited[target]) {
            vertex = queue[head];
            head += 1;
            for (i = 0; i < adjacency[vertex].length; i += 1) {
                neighbor = adjacency[vertex][i];
                if (!visited[neighbor.vertex]) {
                    visited[neighbor.vertex] = true;
                    previous[neighbor.vertex] = vertex;
                    previousCell[neighbor.vertex] = neighbor.cell;
                    queue.push(neighbor.vertex);
                }
            }
        }

        if (!visited[target]) {
            throw new Error("Could not find a closed loop for the entering cell.");
        }

        vertex = target;
        while (vertex !== start) {
            path.push(previousCell[vertex]);
            vertex = previous[vertex];
        }
        path.reverse();

        // The loop starts at the entering cell and follows the tree path
        // from its destination back to its supplier.
        loop = [{ row: entering[0], col: entering[1], sign: "+" }];
        for (i = 0; i < path.length; i += 1) {
            loop.push({
                row: path[i][0],
                col: path[i][1],
                sign: loop.length % 2 === 1 ? "-" : "+"
            });
        }

        if (loop.length < 4 || loop.length % 2 !== 0) {
            throw new Error("The closed loop has an invalid shape.");
        }
        return loop;
    }

    function cloneMatrix(matrix) {
        return matrix.map(function (row) {
            return row.slice();
        });
    }

    function basis_signature(basic) {
        return get_basic_cells([], basic).map(function (cell) {
            return cell[0] + ":" + cell[1];
        }).join("|");
    }

    function verify_allocation(costs, allocation, supply, demand) {
        var rows = allocation.length;
        var cols = allocation[0].length;
        var scale = Math.max(1, sum(supply), sum(demand));
        var tolerance = TOLERANCE * scale;
        var i;
        var j;
        var total;

        for (i = 0; i < rows; i += 1) {
            total = 0;
            for (j = 0; j < cols; j += 1) {
                if (allocation[i][j] < -tolerance) {
                    throw new Error("A MODI adjustment produced a negative allocation.");
                }
                total += allocation[i][j];
            }
            if (Math.abs(total - supply[i]) > tolerance) {
                throw new Error("A MODI adjustment did not preserve supplier " + (i + 1) + "'s supply.");
            }
        }

        for (j = 0; j < cols; j += 1) {
            total = 0;
            for (i = 0; i < rows; i += 1) {
                total += allocation[i][j];
            }
            if (Math.abs(total - demand[j]) > tolerance) {
                throw new Error("A MODI adjustment did not preserve destination " + (j + 1) + "'s demand.");
            }
        }
        calculate_cost(costs, allocation);
    }

    // ==========================================
    // BALANCE CHECK AND INPUT VALIDATION
    // ==========================================

    function validate_inputs(costs, supply, demand) {
        var i;
        var j;

        if (!Array.isArray(costs) || !Array.isArray(supply) || !Array.isArray(demand) ||
                supply.length === 0 || demand.length === 0 || costs.length !== supply.length) {
            throw new Error("Enter at least one supplier and one destination with matching costs.");
        }

        for (i = 0; i < costs.length; i += 1) {
            if (!Array.isArray(costs[i]) || costs[i].length !== demand.length) {
                throw new Error("Every supplier must have one cost for each destination.");
            }
            for (j = 0; j < costs[i].length; j += 1) {
                if (typeof costs[i][j] !== "number" || !isFinite(costs[i][j]) || costs[i][j] < 0) {
                    throw new Error("Transportation costs must be valid, finite, non-negative numbers.");
                }
            }
            if (typeof supply[i] !== "number" || !isFinite(supply[i]) || supply[i] < 0) {
                throw new Error("Supply values must be valid, finite, non-negative numbers.");
            }
        }

        for (j = 0; j < demand.length; j += 1) {
            if (typeof demand[j] !== "number" || !isFinite(demand[j]) || demand[j] < 0) {
                throw new Error("Demand values must be valid, finite, non-negative numbers.");
            }
        }
    }

    function cloneRows(rows) {
        return rows.map(function (row) {
            return row.slice();
        });
    }

    function sum(values) {
        var total = 0;
        var i;
        for (i = 0; i < values.length; i += 1) {
            total += values[i];
        }
        return total;
    }

    function createMatrix(rows, cols, value) {
        var matrix = [];
        var i;
        var j;
        for (i = 0; i < rows; i += 1) {
            matrix[i] = [];
            for (j = 0; j < cols; j += 1) {
                matrix[i][j] = value;
            }
        }
        return matrix;
    }

    function solveTransportationProblem(costs, supply, demand, options) {
        var workingCosts;
        var workingSupply;
        var workingDemand;
        var supplierNames;
        var destinationNames;
        var balance;
        var supplyTotal;
        var demandTotal;
        var difference;
        var allocation;
        var basic;
        var history = [];
        var seenBases = {};
        var iteration = 0;
        var maxIterations = options && options.maxIterations !== undefined ? options.maxIterations : 1000;
        var potentials;
        var delta;
        var entering;
        var minimumDelta;
        var costTolerance;
        var i;
        var j;
        var candidate;
        var loop;
        var negativeCells;
        var theta;
        var leaving;
        var leavingCandidates;
        var before;
        var basicBefore;
        var changes;

        validate_inputs(costs, supply, demand);
        if (!Number.isInteger(maxIterations) || maxIterations < 1) {
            throw new Error("The MODI iteration limit must be a positive whole number.");
        }

        workingCosts = cloneRows(costs);
        workingSupply = supply.slice();
        workingDemand = demand.slice();
        supplierNames = supply.map(function (_, index) {
            return "Supplier " + (index + 1);
        });
        destinationNames = demand.map(function (_, index) {
            return "Destination " + (index + 1);
        });
        supplyTotal = sum(supply);
        demandTotal = sum(demand);
        if (!isFinite(supplyTotal) || !isFinite(demandTotal)) {
            throw new Error("Total supply and demand exceed the supported numeric range.");
        }
        difference = supplyTotal - demandTotal;
        costTolerance = TOLERANCE * Math.max(1, maxValue(costs));

        if (Math.abs(difference) <= TOLERANCE * Math.max(1, supplyTotal, demandTotal)) {
            balance = {
                status: "balanced",
                totalSupply: supplyTotal,
                totalDemand: demandTotal,
                difference: 0
            };
        } else if (difference > 0) {
            workingDemand.push(difference);
            for (i = 0; i < workingCosts.length; i += 1) {
                workingCosts[i].push(0);
            }
            destinationNames.push("Dummy Destination");
            balance = {
                status: "dummy-destination",
                totalSupply: supplyTotal,
                totalDemand: demandTotal,
                difference: difference
            };
        } else {
            difference = -difference;
            workingSupply.push(difference);
            workingCosts.push(new Array(workingDemand.length).fill(0));
            supplierNames.push("Dummy Supplier");
            balance = {
                status: "dummy-supplier",
                totalSupply: supplyTotal,
                totalDemand: demandTotal,
                difference: difference
            };
        }

        allocation = northwest_corner(workingSupply, workingDemand);
        basic = complete_basis(allocation);
        verify_allocation(workingCosts, allocation, workingSupply, workingDemand);

        var initial = {
            allocation: cloneMatrix(allocation),
            basic: cloneMatrix(basic),
            cost: calculate_cost(workingCosts, allocation)
        };

        while (iteration < maxIterations) {
            var signature = basis_signature(basic);
            if (seenBases[signature]) {
                return {
                    status: "incomplete",
                    reason: "A repeated basis was detected; optimization stopped to prevent cycling.",
                    balance: balance,
                    costs: cloneRows(workingCosts),
                    supply: workingSupply.slice(),
                    demand: workingDemand.slice(),
                    supplierNames: supplierNames,
                    destinationNames: destinationNames,
                    initial: initial,
                    history: history,
                    final: null
                };
            }
            seenBases[signature] = true;
            potentials = calculate_uv(workingCosts, basic);
            delta = calculate_delta(workingCosts, basic, potentials.U, potentials.V);
            minimumDelta = null;
            entering = null;

            for (i = 0; i < delta.length; i += 1) {
                for (j = 0; j < delta[i].length; j += 1) {
                    candidate = delta[i][j];
                    if (candidate !== null && (minimumDelta === null || candidate < minimumDelta)) {
                        minimumDelta = candidate;
                        entering = [i, j];
                    }
                }
            }

            if (minimumDelta === null || minimumDelta >= -costTolerance) {
                history.push({
                    iteration: iteration + 1,
                    type: "optimality",
                    allocationBefore: cloneMatrix(allocation),
                    basic: cloneMatrix(basic),
                    U: potentials.U.slice(),
                    V: potentials.V.slice(),
                    delta: cloneMatrix(delta),
                    minimumDelta: minimumDelta,
                    isOptimal: true
                });
                return {
                    status: "optimal",
                    balance: balance,
                    costs: cloneRows(workingCosts),
                    supply: workingSupply.slice(),
                    demand: workingDemand.slice(),
                    supplierNames: supplierNames,
                    destinationNames: destinationNames,
                    initial: initial,
                    history: history,
                    final: {
                        allocation: cloneMatrix(allocation),
                        basic: cloneMatrix(basic),
                        cost: calculate_cost(workingCosts, allocation),
                        U: potentials.U.slice(),
                        V: potentials.V.slice(),
                        delta: cloneMatrix(delta),
                        minimumDelta: minimumDelta
                    }
                };
            }

            loop = find_closed_loop(basic, entering);
            negativeCells = loop.filter(function (cell) {
                return cell.sign === "-";
            });
            theta = Infinity;
            for (i = 0; i < negativeCells.length; i += 1) {
                theta = Math.min(theta, allocation[negativeCells[i].row][negativeCells[i].col]);
            }

            leavingCandidates = negativeCells.filter(function (cell) {
                return Math.abs(allocation[cell.row][cell.col] - theta) <=
                    TOLERANCE * Math.max(1, Math.abs(theta));
            }).sort(function (first, second) {
                return first.row - second.row || first.col - second.col;
            });
            leaving = leavingCandidates[0];
            before = cloneMatrix(allocation);
            basicBefore = cloneMatrix(basic);
            changes = [];

            for (i = 0; i < loop.length; i += 1) {
                candidate = loop[i];
                if (candidate.sign === "+") {
                    allocation[candidate.row][candidate.col] += theta;
                } else {
                    allocation[candidate.row][candidate.col] -= theta;
                }
                if (Math.abs(allocation[candidate.row][candidate.col]) <=
                        TOLERANCE * Math.max(1, Math.abs(theta))) {
                    allocation[candidate.row][candidate.col] = 0;
                }
                changes.push({
                    row: candidate.row,
                    col: candidate.col,
                    sign: candidate.sign,
                    before: before[candidate.row][candidate.col],
                    after: allocation[candidate.row][candidate.col]
                });
            }

            basic[entering[0]][entering[1]] = true;
            basic[leaving.row][leaving.col] = false;
            validate_basis(basic);
            verify_allocation(workingCosts, allocation, workingSupply, workingDemand);

            history.push({
                iteration: iteration + 1,
                type: "pivot",
                allocationBefore: before,
                basicBefore: basicBefore,
                U: potentials.U.slice(),
                V: potentials.V.slice(),
                delta: cloneMatrix(delta),
                minimumDelta: minimumDelta,
                entering: entering.slice(),
                loop: loop.map(function (cell) {
                    return { row: cell.row, col: cell.col, sign: cell.sign };
                }),
                theta: theta,
                leaving: { row: leaving.row, col: leaving.col },
                changes: changes,
                allocationAfter: cloneMatrix(allocation),
                basicAfter: cloneMatrix(basic),
                costAfter: calculate_cost(workingCosts, allocation)
            });
            iteration += 1;
        }

        return {
            status: "incomplete",
            reason: "The MODI iteration limit was reached before optimality was established.",
            balance: balance,
            costs: cloneRows(workingCosts),
            supply: workingSupply.slice(),
            demand: workingDemand.slice(),
            supplierNames: supplierNames,
            destinationNames: destinationNames,
            initial: initial,
            history: history,
            final: null
        };
    }

    function maxValue(matrix) {
        var maximum = 0;
        var i;
        var j;
        for (i = 0; i < matrix.length; i += 1) {
            for (j = 0; j < matrix[i].length; j += 1) {
                maximum = Math.max(maximum, Math.abs(matrix[i][j]));
            }
        }
        return maximum;
    }

    var transportationSolver = {
        northwest_corner: northwest_corner,
        calculate_cost: calculate_cost,
        get_basic_cells: get_basic_cells,
        calculate_uv: calculate_uv,
        calculate_delta: calculate_delta,
        solveTransportationProblem: solveTransportationProblem
    };

    if (typeof module !== "undefined" && module.exports) {
        module.exports = transportationSolver;
    } else if (typeof window !== "undefined") {
        window.TransportationSolver = transportationSolver;
    }
}());
