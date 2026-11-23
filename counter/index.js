var mongoose = require("@datanimbus/mongoose");
var date = process.env.EXPIRE ? process.env.EXPIRE : new Date("3000-12-31");
var counterSchema = new mongoose.Schema({
    _id: {
        type: String
    },
    next: {
        type: Number
    },
    expiresAt: {
        type: Date,
        default: date
    }
});
counterSchema.index({
    expiresAt: 1
}, {
        expireAfterSeconds: 0
    });
var counterModel = mongoose.model("counter", counterSchema);
var setDefaults = function (sequenceName, defaultValue) {
    if (!sequenceName) {
        return;
    }
    defaultValue = defaultValue ? defaultValue - 1 : 0;
    counterModel.create({
        _id: sequenceName,
        next: defaultValue
    }).then(() => { }, () => { });
};
var getCount = function (sequenceName, expire, callback) {
    var options = {};
    if (!expire) {
        expire = date;
    }
    options.returnDocument = "after";
    options.upsert = true;
    options.setDefaultsOnInsert = true;
    var promise = counterModel.findByIdAndUpdate(sequenceName, {
        $inc: {
            next: 1
        },
        $set: {
            expiresAt: expire
        }
    }, options).exec();
    if (typeof callback === "function") {
        promise.then(doc => callback(null, doc), err => callback(err));
    }
    return promise;
};

function getIdGenerator(prefix, counterName, suffix, padding, counter) {
    if (counter || counter === 0) {
        counter = parseInt(counter, 10);
        setDefaults(counterName, counter);
    }
    return async function () {
        prefix = prefix ? prefix : "";
        suffix = suffix ? suffix : "";
        if (!this._id) {
            this._id = await generateId(prefix, counterName, suffix, padding, counter);
        }
    };
}

async function generateId(prefix, counterName, suffix, padding, counter) {
    prefix = prefix ? prefix : "";
    suffix = suffix ? suffix : "";
    if (counter || counter === 0) {
        const doc = await getCount(counterName, null);
        let nextNo = padding ? Math.pow(10, padding) + doc.next : doc.next;
        nextNo = nextNo.toString();
        if (padding && parseInt(nextNo.substr(0, 1)) > 1) {
            throw new Error("length of _id is exceeding counter");
        }
        return padding ? prefix + nextNo.substr(1) + suffix : prefix + nextNo + suffix;
    } else if (padding) {
        return prefix + rand(padding) + suffix;
    } else {
        const doc = await getCount(counterName, null);
        return prefix + doc.next;
    }
}

function rand(_i) {
    var i = Math.pow(10, _i - 1);
    var j = Math.pow(10, _i) - 1;
    return ((Math.floor(Math.random() * (j - i + 1)) + i));
};

function transactionIdGenerator() {
    return async function () {
        var date = new Date();
        date.setDate(date.getDate() + 1);
        if (!this._id) {
            const doc = await getCount("universalTransactionId" + date.getDate(), date);
            var count = 1000000;
            count += doc.next;
            date.setDate(date.getDate() - 1);
            this._id = count.toString() + date.getTime();
        }
    };
}

// Mongoose 9 no longer supports parallel (isAsync) middleware, so this is the same as transactionIdGenerator.
function transactionIdGeneratorParallel() {
    return transactionIdGenerator();
}
module.exports.transactionIdGeneratorParallel = transactionIdGeneratorParallel;
module.exports.transactionIdGenerator = transactionIdGenerator;
module.exports.getIdGenerator = getIdGenerator;
module.exports.generateId = generateId;
module.exports.getCount = getCount;
module.exports.setDefaults = setDefaults;

