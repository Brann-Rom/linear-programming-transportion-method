"use strict";

var assert = require("assert");
var solver = require("../transportation.js");
var tolerance = 1e-8;

function assertClose(actual, expected, message) {
    assert(Math.abs(actual - expected) <= tolerance, message || (actual + " is not close to " + expected));
}

function verifySolution(result) {
    var allocation;
    var basic;
    var row;
    var column;
    var total;
    var step;
    var counts;
    var cell;
    var index;

    assert.strictEqual(result.status, "optimal", result.reason);
    allocation = result.final.allocation;
    basic = result.final.basic;
    assert.strictEqual(
        solver.get_basic_cells([], basic).length,
        result.supply.length + result.demand.length - 1
    );

    for (row = 0; row < allocation.length; row += 1) {
        total = 0;
        for (column = 0; column < allocation[row].length; column += 1) {
            assert(allocation[row][column] >= -tolerance, "Allocations must not be negative.");
            total += allocation[row][column];
        }
        assertClose(total, result.supply[row], "Supplier " + (row + 1) + " is not balanced.");
    }

    for (column = 0; column < result.demand.length; column += 1) {
        total = 0;
        for (row = 0; row < allocation.length; row += 1) {
            total += allocation[row][column];
        }
        assertClose(total, result.demand[column], "Destination " + (column + 1) + " is not balanced.");
    }

    assertClose(result.final.cost, solver.calculate_cost(result.costs, allocation));
    for (row = 0; row < result.final.delta.length; row += 1) {
        for (column = 0; column < result.final.delta[row].length; column += 1) {
            if (result.final.delta[row][column] !== null) {
                assert(result.final.delta[row][column] >= -tolerance, "A negative non-basic delta remains.");
            }
        }
    }

    for (index = 0; index < result.history.length; index += 1) {
        step = result.history[index];
        if (step.type !== "pivot") {
            continue;
        }
        counts = new Array(step.allocationBefore.length + step.allocationBefore[0].length).fill(0);
        for (row = 0; row < step.loop.length; row += 1) {
            cell = step.loop[row];
            counts[cell.row] += 1;
            counts[step.allocationBefore.length + cell.col] += 1;
            if (row > 0) {
                assert.notStrictEqual(cell.sign, step.loop[row - 1].sign, "Loop signs must alternate.");
            }
        }
        assert.strictEqual(step.loop[0].sign, "+", "The entering cell must have a positive sign.");
        assert(counts.every(function (count) {
            return count === 0 || count === 2;
        }), "Each loop row and column must contain exactly two positions.");
        assert.strictEqual(
            solver.get_basic_cells([], step.basicAfter).length,
            result.supply.length + result.demand.length - 1
        );
    }
}

function bruteForceCost(costs, supply, demand) {
    var remainingDemand = demand.slice();
    var bestCost = Infinity;

    function assign(row, column, remainingSupply, cost) {
        var amount;
        var maximum;

        if (row === supply.length) {
            if (remainingDemand.every(function (value) {
                return value === 0;
            })) {
                bestCost = Math.min(bestCost, cost);
            }
            return;
        }

        if (column === demand.length - 1) {
            if (remainingSupply <= remainingDemand[column]) {
                remainingDemand[column] -= remainingSupply;
                assign(
                    row + 1,
                    0,
                    row + 1 < supply.length ? supply[row + 1] : 0,
                    cost + remainingSupply * costs[row][column]
                );
                remainingDemand[column] += remainingSupply;
            }
            return;
        }

        maximum = Math.min(remainingSupply, remainingDemand[column]);
        for (amount = 0; amount <= maximum; amount += 1) {
            remainingDemand[column] -= amount;
            assign(
                row,
                column + 1,
                remainingSupply - amount,
                cost + amount * costs[row][column]
            );
            remainingDemand[column] += amount;
        }
    }

    assign(0, 0, supply[0], 0);
    return bestCost;
}

function testSmallIntegerProblemsAgainstBruteForce() {
    var seed;
    var state;
    var costs;
    var result;
    var row;
    var column;
    var supply = [3, 2, 3];
    var demand = [2, 3, 3];

    for (seed = 1; seed <= 120; seed += 1) {
        state = seed;
        costs = [];
        for (row = 0; row < 3; row += 1) {
            costs[row] = [];
            for (column = 0; column < 3; column += 1) {
                state = (state * 48271) % 2147483647;
                costs[row][column] = state % 19;
            }
        }
        result = solver.solveTransportationProblem(costs, supply, demand);
        verifySolution(result);
        assertClose(result.final.cost, bruteForceCost(costs, supply, demand));
    }
}

function testTiedEnteringCellRule() {
    var costs = [
        [0, 3, 6],
        [1, 7, 9],
        [0, 1, 5]
    ];
    var result = solver.solveTransportationProblem(costs, [1, 1, 1], [1, 1, 1]);
    var pivots = result.history.filter(function (step) {
        return step.type === "pivot";
    });
    var pivot;
    var tiedCells = [];
    var row;
    var column;
    var candidateCells;
    var stepIndex;

    verifySolution(result);
    for (stepIndex = 0; stepIndex < pivots.length; stepIndex += 1) {
        candidateCells = [];
        for (row = 0; row < pivots[stepIndex].delta.length; row += 1) {
            for (column = 0; column < pivots[stepIndex].delta[row].length; column += 1) {
                if (pivots[stepIndex].delta[row][column] !== null &&
                        Math.abs(pivots[stepIndex].delta[row][column] - pivots[stepIndex].minimumDelta) <= tolerance) {
                    candidateCells.push([row, column]);
                }
            }
        }
        if (candidateCells.length > 1) {
            pivot = pivots[stepIndex];
            tiedCells = candidateCells;
            break;
        }
    }
    assert(tiedCells.length > 1, "The fixture must exercise tied minimum deltas.");
    tiedCells.sort(function (first, second) {
        return first[0] - second[0] || first[1] - second[1];
    });
    assert.deepStrictEqual(pivot.entering, tiedCells[0]);
}

var alreadyOptimal = solver.solveTransportationProblem(
    [[1, 8], [7, 2]],
    [4, 6],
    [4, 6]
);
verifySolution(alreadyOptimal);
assert.strictEqual(alreadyOptimal.history.filter(function (step) {
    return step.type === "pivot";
}).length, 0);

var onePivot = solver.solveTransportationProblem(
    [[10, 1], [1, 10]],
    [5, 5],
    [5, 5]
);
verifySolution(onePivot);
assert.strictEqual(onePivot.history.filter(function (step) {
    return step.type === "pivot";
}).length, 1);
assertClose(onePivot.final.cost, 10);

var multiplePivots = solver.solveTransportationProblem(
    [[11, 5, 17], [7, 14, 15], [17, 4, 0]],
    [3, 2, 3],
    [2, 3, 3]
);
verifySolution(multiplePivots);
assert.strictEqual(multiplePivots.history.filter(function (step) {
    return step.type === "pivot";
}).length, 2);

var originalCosts = [[2, 3], [4, 1]];
var originalSupply = [5, 7];
var originalDemand = [5, 5];
var excessSupply = solver.solveTransportationProblem(originalCosts, originalSupply, originalDemand);
verifySolution(excessSupply);
assert.strictEqual(excessSupply.balance.status, "dummy-destination");
assert.deepStrictEqual(originalCosts, [[2, 3], [4, 1]]);
assert.deepStrictEqual(originalSupply, [5, 7]);
assert.deepStrictEqual(originalDemand, [5, 5]);

var excessDemand = solver.solveTransportationProblem(
    [[2, 3], [4, 1]],
    [5, 5],
    [3, 8]
);
verifySolution(excessDemand);
assert.strictEqual(excessDemand.balance.status, "dummy-supplier");

verifySolution(solver.solveTransportationProblem(
    [[1, 4, 2], [5, 1, 3], [2, 6, 1]],
    [0, 4, 6],
    [3, 0, 7]
));
verifySolution(solver.solveTransportationProblem(
    [[1.25, 4.5], [3.75, 0.5]],
    [1.2, 2.3],
    [0.7, 2.8]
));
testSmallIntegerProblemsAgainstBruteForce();
testTiedEnteringCellRule();

assert.throws(function () {
    solver.solveTransportationProblem([[1, -1]], [2], [1, 1]);
}, /non-negative/);
assert.throws(function () {
    solver.solveTransportationProblem([[1]], [NaN], [1]);
}, /Supply/);
assert.strictEqual(solver.solveTransportationProblem(
    [[10, 1], [1, 10]],
    [5, 5],
    [5, 5],
    { maxIterations: 1 }
).status, "incomplete");

console.log("Transportation solver tests passed.");
