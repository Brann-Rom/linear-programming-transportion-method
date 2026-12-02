(function () {
    "use strict";

    var defaultCosts = [
        [8, 6, 10, 9],
        [9, 12, 13, 7],
        [14, 9, 16, 5]
    ];
    var defaultSupply = [20, 30, 25];
    var defaultDemand = [10, 25, 20, 20];

    var form = document.getElementById("problem-form");
    var inputHead = document.getElementById("input-head");
    var inputBody = document.getElementById("input-body");
    var inputFoot = document.getElementById("input-foot");
    var inputError = document.getElementById("input-error");
    var results = document.getElementById("results");
    var balanceStatus = document.getElementById("balance-status");
    var balanceSummary = document.getElementById("balance-summary");
    var initialSolution = document.getElementById("initial-solution");
    var iterationHistory = document.getElementById("iteration-history");
    var finalStatus = document.getElementById("final-status");
    var finalSolution = document.getElementById("final-solution");

    // ==========================================
    // INPUT SECTION
    // ==========================================

    function numberInput(value, label, attributes) {
        var input = document.createElement("input");
        input.type = "number";
        input.min = "0";
        input.step = "any";
        input.required = true;
        input.value = String(value);
        input.setAttribute("aria-label", label);
        Object.keys(attributes || {}).forEach(function (name) {
            input.setAttribute(name, attributes[name]);
        });
        return input;
    }

    function renderInputs(costs, supply, demand) {
        var row;
        var cell;
        var input;
        var i;
        var j;

        inputHead.replaceChildren();
        inputBody.replaceChildren();
        inputFoot.replaceChildren();

        row = document.createElement("tr");
        cell = document.createElement("th");
        cell.scope = "col";
        cell.textContent = "Supplier";
        row.appendChild(cell);
        for (j = 0; j < demand.length; j += 1) {
            cell = document.createElement("th");
            cell.scope = "col";
            cell.textContent = "Destination " + (j + 1);
            row.appendChild(cell);
        }
        cell = document.createElement("th");
        cell.scope = "col";
        cell.textContent = "Supply";
        row.appendChild(cell);
        inputHead.appendChild(row);

        for (i = 0; i < supply.length; i += 1) {
            row = document.createElement("tr");
            cell = document.createElement("th");
            cell.scope = "row";
            cell.textContent = "Supplier " + (i + 1);
            row.appendChild(cell);

            for (j = 0; j < demand.length; j += 1) {
                cell = document.createElement("td");
                input = numberInput(costs[i][j], "Supplier " + (i + 1) + " to Destination " + (j + 1), {
                    "data-cost-row": String(i),
                    "data-cost-col": String(j)
                });
                cell.appendChild(input);
                row.appendChild(cell);
            }

            // SUPPLY INPUT
            cell = document.createElement("td");
            input = numberInput(supply[i], "Supply for Supplier " + (i + 1), {
                "data-supply": String(i)
            });
            cell.appendChild(input);
            row.appendChild(cell);
            inputBody.appendChild(row);
        }

        // DEMAND INPUT
        row = document.createElement("tr");
        cell = document.createElement("th");
        cell.scope = "row";
        cell.textContent = "Demand";
        row.appendChild(cell);
        for (j = 0; j < demand.length; j += 1) {
            cell = document.createElement("td");
            input = numberInput(demand[j], "Demand for Destination " + (j + 1), {
                "data-demand": String(j)
            });
            cell.appendChild(input);
            row.appendChild(cell);
        }
        cell = document.createElement("td");
        cell.textContent = "—";
        cell.setAttribute("aria-label", "Not applicable");
        row.appendChild(cell);
        inputFoot.appendChild(row);
    }

    function readNumericInput(input, label) {
        var rawValue = input.value.trim();
        var value;
        if (rawValue === "") {
            throw new Error(label + " is required.");
        }
        value = Number(rawValue);
        if (!Number.isFinite(value)) {
            throw new Error(label + " must be a valid finite number.");
        }
        if (value < 0) {
            throw new Error(label + " cannot be negative.");
        }
        return value;
    }

    function readProblem() {
        var costInputs = form.querySelectorAll("[data-cost-row]");
        var supplyInputs = form.querySelectorAll("[data-supply]");
        var demandInputs = form.querySelectorAll("[data-demand]");
        var costs = [];
        var supply = [];
        var demand = [];
        var i;
        var j;
        var rowCount = supplyInputs.length;
        var columnCount = demandInputs.length;

        if (rowCount < 1 || columnCount < 1) {
            throw new Error("Enter at least one supplier and one destination.");
        }

        for (i = 0; i < rowCount; i += 1) {
            costs[i] = [];
            for (j = 0; j < columnCount; j += 1) {
                costs[i][j] = readNumericInput(
                    form.querySelector('[data-cost-row="' + i + '"][data-cost-col="' + j + '"]'),
                    "Cost for Supplier " + (i + 1) + " to Destination " + (j + 1)
                );
            }
            supply[i] = readNumericInput(supplyInputs[i], "Supply for Supplier " + (i + 1));
        }
        for (j = 0; j < columnCount; j += 1) {
            demand[j] = readNumericInput(demandInputs[j], "Demand for Destination " + (j + 1));
        }
        return { costs: costs, supply: supply, demand: demand };
    }

    function readInputState() {
        var supplyInputs = form.querySelectorAll("[data-supply]");
        var demandInputs = form.querySelectorAll("[data-demand]");
        var costs = [];
        var supply = [];
        var demand = [];
        var i;
        var j;

        for (i = 0; i < supplyInputs.length; i += 1) {
            costs[i] = [];
            for (j = 0; j < demandInputs.length; j += 1) {
                costs[i][j] = form.querySelector(
                    '[data-cost-row="' + i + '"][data-cost-col="' + j + '"]'
                ).value;
            }
            supply[i] = supplyInputs[i].value;
        }
        for (j = 0; j < demandInputs.length; j += 1) {
            demand[j] = demandInputs[j].value;
        }
        return { costs: costs, supply: supply, demand: demand };
    }

    function formatNumber(value) {
        if (value === null || value === undefined || !Number.isFinite(value)) {
            return "—";
        }
        if (Object.is(value, -0) || Math.abs(value) < 0.0000005) {
            value = 0;
        }
        return new Intl.NumberFormat(undefined, {
            maximumFractionDigits: 6
        }).format(value);
    }

    function formatCellName(row, col, result) {
        return "(" + result.supplierNames[row] + ", " + result.destinationNames[col] + ")";
    }

    function setClassIfDummy(element, label) {
        if (label.indexOf("Dummy ") === 0) {
            element.classList.add("dummy-label");
        }
    }

    function renderMatrixTable(matrix, options) {
        options = options || {};
        var result = options.result;
        var table = document.createElement("table");
        var head = document.createElement("thead");
        var body = document.createElement("tbody");
        var row = document.createElement("tr");
        var cell = document.createElement("th");
        var loopByPosition = {};
        var i;
        var j;
        var value;
        var position;
        var marks;

        table.className = "result-table";
        cell.scope = "col";
        cell.textContent = "Supplier";
        row.appendChild(cell);
        for (j = 0; j < matrix[0].length; j += 1) {
            cell = document.createElement("th");
            cell.scope = "col";
            cell.textContent = result.destinationNames[j];
            setClassIfDummy(cell, result.destinationNames[j]);
            row.appendChild(cell);
        }
        head.appendChild(row);

        if (options.loop) {
            options.loop.forEach(function (loopCell) {
                loopByPosition[loopCell.row + ":" + loopCell.col] = loopCell;
            });
        }

        for (i = 0; i < matrix.length; i += 1) {
            row = document.createElement("tr");
            cell = document.createElement("th");
            cell.scope = "row";
            cell.textContent = result.supplierNames[i];
            setClassIfDummy(cell, result.supplierNames[i]);
            row.appendChild(cell);

            for (j = 0; j < matrix[i].length; j += 1) {
                cell = document.createElement("td");
                value = matrix[i][j];
                cell.textContent = value === null ? "—" : formatNumber(value);
                position = loopByPosition[i + ":" + j];
                marks = [];

                if (options.basic && options.basic[i][j]) {
                    cell.classList.add("cell-basic");
                    marks.push("Basic");
                }
                if (options.entering && options.entering[0] === i && options.entering[1] === j) {
                    cell.classList.add("cell-entering");
                    marks.push("Entering");
                }
                if (options.leaving && options.leaving.row === i && options.leaving.col === j) {
                    cell.classList.add("cell-leaving");
                    marks.push("Leaving");
                }
                if (position) {
                    cell.classList.add(position.sign === "+" ? "cell-positive" : "cell-negative");
                    marks.push(position.sign + " loop");
                }
                if (value !== null && value < 0) {
                    cell.classList.add("delta-value-negative");
                }
                if (marks.length > 0) {
                    var mark = document.createElement("small");
                    mark.className = "cell-mark";
                    mark.textContent = marks.join(" · ");
                    cell.appendChild(mark);
                }
                row.appendChild(cell);
            }
            body.appendChild(row);
        }

        table.appendChild(head);
        table.appendChild(body);
        var wrapper = document.createElement("div");
        wrapper.className = "table-scroll result-scroll";
        wrapper.appendChild(table);
        return wrapper;
    }

    function renderVectorTable(name, labels, values) {
        var table = document.createElement("table");
        var head = document.createElement("thead");
        var body = document.createElement("tbody");
        var row = document.createElement("tr");
        var cell;
        var i;
        table.className = "vector-table";
        cell = document.createElement("th");
        cell.textContent = name;
        row.appendChild(cell);
        for (i = 0; i < labels.length; i += 1) {
            cell = document.createElement("th");
            cell.textContent = labels[i];
            setClassIfDummy(cell, labels[i]);
            row.appendChild(cell);
        }
        head.appendChild(row);
        row = document.createElement("tr");
        cell = document.createElement("th");
        cell.scope = "row";
        cell.textContent = name;
        row.appendChild(cell);
        for (i = 0; i < values.length; i += 1) {
            cell = document.createElement("td");
            cell.textContent = formatNumber(values[i]);
            row.appendChild(cell);
        }
        body.appendChild(row);
        table.appendChild(head);
        table.appendChild(body);
        return table;
    }

    function renderPotentials(step, result) {
        var block = document.createElement("div");
        var heading = document.createElement("h3");
        var tables = document.createElement("div");
        block.className = "result-block";
        heading.textContent = "U and V values";
        tables.className = "modi-values";
        tables.appendChild(renderVectorTable("U", result.supplierNames, step.U));
        tables.appendChild(renderVectorTable("V", result.destinationNames, step.V));
        block.appendChild(heading);
        block.appendChild(tables);
        return block;
    }

    function renderCostBreakdown(costs, allocation) {
        var terms = [];
        var i;
        var j;
        for (i = 0; i < allocation.length; i += 1) {
            for (j = 0; j < allocation[i].length; j += 1) {
                if (allocation[i][j] > 0) {
                    terms.push("(" + formatNumber(allocation[i][j]) + " × " + formatNumber(costs[i][j]) + ")");
                }
            }
        }
        return terms.length > 0 ? terms.join(" + ") : "No positive allocations";
    }

    function appendAllocation(container, title, allocation, basic, result, decorations) {
        var block = document.createElement("div");
        var heading = document.createElement("h3");
        var table;
        block.className = "result-block";
        heading.textContent = title;
        block.appendChild(heading);
        table = renderMatrixTable(allocation, {
            result: result,
            basic: basic,
            entering: decorations && decorations.entering,
            leaving: decorations && decorations.leaving,
            loop: decorations && decorations.loop
        });
        block.appendChild(table);
        container.appendChild(block);
    }

    function renderInitial(result) {
        var costLine = document.createElement("p");
        var total = document.createElement("p");
        initialSolution.replaceChildren();
        appendAllocation(initialSolution, "Initial allocation matrix", result.initial.allocation, result.initial.basic, result);
        costLine.className = "cost-breakdown";
        costLine.textContent = renderCostBreakdown(result.costs, result.initial.allocation) + " = " + formatNumber(result.initial.cost);
        total.className = "total-cost";
        total.textContent = "Initial transportation cost: " + formatNumber(result.initial.cost);
        initialSolution.appendChild(costLine);
        initialSolution.appendChild(total);
    }

    function renderDelta(step, result) {
        var block = document.createElement("div");
        var heading = document.createElement("h3");
        var note = document.createElement("p");
        block.className = "result-block";
        heading.textContent = "Delta values";
        if (step.minimumDelta === null) {
            note.textContent = "No non-basic cells remain.";
        } else if (step.isOptimal) {
            note.textContent = "Minimum non-basic delta: " + formatNumber(step.minimumDelta) + ".";
        } else {
            note.textContent = "Most negative delta: " + formatNumber(step.minimumDelta) + ".";
        }
        block.appendChild(heading);
        block.appendChild(renderMatrixTable(step.delta, { result: result }));
        block.appendChild(note);
        return block;
    }

    function renderHistoryStep(step, result) {
        var details = document.createElement("details");
        var summary = document.createElement("summary");
        var content = document.createElement("div");
        var loopLine;
        var pivotBox;
        var changes;

        details.className = "iteration-card";
        summary.textContent = "Iteration " + step.iteration + " — " +
            (step.type === "pivot" ? "MODI calculation and adjustment" : "MODI optimality test");
        content.className = "iteration-content";
        if (step.type === "optimality") {
            details.open = true;
            appendAllocation(content, "Allocation matrix before optimality test", step.allocationBefore, step.basic, result);
            content.appendChild(renderPotentials(step, result));
            content.appendChild(renderDelta(step, result));
            var optimalNote = document.createElement("p");
            optimalNote.className = "total-cost";
            optimalNote.textContent = step.isOptimal
                ? "Optimality test: all non-basic delta values are non-negative within numerical tolerance."
                : "A negative delta remains.";
            content.appendChild(optimalNote);
        } else {
            appendAllocation(content, "Allocation matrix before adjustment", step.allocationBefore, step.basicBefore, result, {
                entering: step.entering,
                leaving: step.leaving,
                loop: step.loop
            });
            content.appendChild(renderPotentials(step, result));
            content.appendChild(renderDelta(step, result));

            pivotBox = document.createElement("div");
            pivotBox.className = "pivot-details";
            var enteringLine = document.createElement("p");
            enteringLine.textContent = "Entering cell: " + formatCellName(step.entering[0], step.entering[1], result) +
                " (delta " + formatNumber(step.minimumDelta) + ")";
            loopLine = document.createElement("p");
            loopLine.className = "loop-path";
            loopLine.textContent = "Closed loop: " + step.loop.map(function (cell) {
                return formatCellName(cell.row, cell.col, result) + " " + cell.sign;
            }).join(" → ");
            var thetaLine = document.createElement("p");
            thetaLine.textContent = "Theta: " + formatNumber(step.theta);
            var leavingLine = document.createElement("p");
            leavingLine.textContent = "Leaving cell: " + formatCellName(step.leaving.row, step.leaving.col, result);
            pivotBox.appendChild(enteringLine);
            pivotBox.appendChild(loopLine);
            pivotBox.appendChild(thetaLine);
            pivotBox.appendChild(leavingLine);
            changes = document.createElement("ul");
            changes.className = "change-list";
            step.changes.forEach(function (change) {
                var item = document.createElement("li");
                item.textContent = formatCellName(change.row, change.col, result) + ": " +
                    formatNumber(change.before) + " " + change.sign + " " + formatNumber(step.theta) +
                    " → " + formatNumber(change.after);
                changes.appendChild(item);
            });
            pivotBox.appendChild(changes);
            content.appendChild(pivotBox);
            appendAllocation(content, "Allocation matrix after adjustment", step.allocationAfter, step.basicAfter, result);
            var cost = document.createElement("p");
            cost.className = "total-cost";
            cost.textContent = "Updated transportation cost: " + formatNumber(step.costAfter);
            content.appendChild(cost);
        }

        details.appendChild(summary);
        details.appendChild(content);
        return details;
    }

    // ==========================================
    // OUTPUT
    // ==========================================

    function renderBalance(result) {
        var balance = result.balance;
        var statusText;
        var workingTotalSupply;
        var workingTotalDemand;
        if (balance.status === "dummy-destination") {
            statusText = "UNBALANCED PROBLEM — DUMMY DESTINATION ADDED";
        } else if (balance.status === "dummy-supplier") {
            statusText = "UNBALANCED PROBLEM — DUMMY SUPPLIER ADDED";
        } else {
            statusText = "BALANCED PROBLEM";
        }
        balanceStatus.textContent = statusText;
        balanceStatus.className = "status-badge" + (balance.status === "balanced" ? "" : " warning");

        workingTotalSupply = balance.totalSupply +
            (balance.status === "dummy-supplier" ? balance.difference : 0);
        workingTotalDemand = balance.totalDemand +
            (balance.status === "dummy-destination" ? balance.difference : 0);
        balanceSummary.replaceChildren();
        [
            ["Original total supply", formatNumber(balance.totalSupply)],
            ["Original total demand", formatNumber(balance.totalDemand)],
            ["Working total supply", formatNumber(workingTotalSupply)],
            ["Working total demand", formatNumber(workingTotalDemand)]
        ].forEach(function (item) {
            var card = document.createElement("div");
            var label = document.createElement("span");
            var value = document.createElement("strong");
            card.className = "summary-item";
            label.textContent = item[0];
            value.textContent = item[1];
            card.appendChild(label);
            card.appendChild(value);
            balanceSummary.appendChild(card);
        });
    }

    function renderFinal(result) {
        finalSolution.replaceChildren();
        if (result.status === "optimal") {
            finalStatus.textContent = "OPTIMAL SOLUTION FOUND";
            finalStatus.className = "status-badge";
            appendAllocation(finalSolution, "Final allocation matrix", result.final.allocation, result.final.basic, result);
            var cost = document.createElement("p");
            cost.className = "total-cost";
            cost.textContent = "Final transportation cost: " + formatNumber(result.final.cost);
            finalSolution.appendChild(cost);
            var optimality = document.createElement("p");
            optimality.textContent = "Final optimality test: all non-basic delta values are non-negative within numerical tolerance.";
            finalSolution.appendChild(optimality);
        } else {
            finalStatus.textContent = "CALCULATION INCOMPLETE";
            finalStatus.className = "status-badge error";
            var notice = document.createElement("div");
            var reason = document.createElement("p");
            var current = document.createElement("p");
            var allocation = result.initial.allocation;
            notice.className = "incomplete-notice";
            reason.textContent = result.reason;
            notice.appendChild(reason);
            if (result.history.length > 0) {
                var last = result.history[result.history.length - 1];
                if (last.type === "pivot") {
                    allocation = last.allocationAfter;
                }
            }
            current.textContent = "The latest feasible allocation is shown below; it is not labeled optimal.";
            notice.appendChild(current);
            finalSolution.appendChild(notice);
            appendAllocation(finalSolution, "Latest feasible allocation", allocation, null, result);
            var currentCost = document.createElement("p");
            currentCost.className = "total-cost";
            currentCost.textContent = "Latest allocation cost: " + formatNumber(
                window.TransportationSolver.calculate_cost(result.costs, allocation)
            );
            finalSolution.appendChild(currentCost);
        }
    }

    function showResults(result) {
        renderBalance(result);
        renderInitial(result);
        iterationHistory.replaceChildren();
        result.history.forEach(function (step) {
            iterationHistory.appendChild(renderHistoryStep(step, result));
        });
        renderFinal(result);
        results.hidden = false;
        results.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    document.getElementById("add-supplier").addEventListener("click", function () {
        var problem = readInputState();
        problem.costs.push(new Array(problem.demand.length).fill(0));
        problem.supply.push(0);
        renderInputs(problem.costs, problem.supply, problem.demand);
        results.hidden = true;
        inputError.hidden = true;
    });

    document.getElementById("add-destination").addEventListener("click", function () {
        var problem = readInputState();
        problem.costs.forEach(function (row) {
            row.push(0);
        });
        problem.demand.push(0);
        renderInputs(problem.costs, problem.supply, problem.demand);
        results.hidden = true;
        inputError.hidden = true;
    });

    document.getElementById("reset-problem").addEventListener("click", function () {
        renderInputs(defaultCosts, defaultSupply, defaultDemand);
        inputError.hidden = true;
        results.hidden = true;
    });

    form.addEventListener("input", function () {
        inputError.hidden = true;
        results.hidden = true;
    });

    form.addEventListener("submit", function (event) {
        var problem;
        event.preventDefault();
        inputError.hidden = true;
        try {
            problem = readProblem();
            showResults(window.TransportationSolver.solveTransportationProblem(
                problem.costs,
                problem.supply,
                problem.demand
            ));
        } catch (error) {
            inputError.textContent = error.message;
            inputError.hidden = false;
        }
    });

    renderInputs(defaultCosts, defaultSupply, defaultDemand);
}());
