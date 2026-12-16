import {STORE_DIR} from '../fs.js'
import prompts from "prompts";
import fs from "fs/promises"
import { createReadStream,  createWriteStream, appendFileSync  } from "fs";
import argon2, { argon2id } from "argon2"
import path from "path"
import { is_dir_exist } from '../fs.js';
import crypto from "crypto"

// cmd -- vault lock

// take password 
// generate encrytion key, salt 
// store the salt, more data in app paths {not now}
// find not how many file are there
// list them one by one for encryption
// encrypt all files in vault 
// change permission of the vault (non readable)

async function takePasswordOnce(){
    const passwords = await prompts([
        {
            type: "password",
            name: "pwd",
            message: "Password: "
        },
        {
            type: "password",
            name: "confirmPwd",
            message: "Confirm Password: "
        }
    ])

    return passwords;

}


function checkBothPaswordSame(pwds){
    const pwd = pwds?.pwd;
    const confirmPwd = pwds?.confirmPwd;

    if (pwd == confirmPwd){
        return pwd;

    }else {
        console.log("Passwords dont match...😂 try again...")
        takePasswordOnce()
    }
}

async function generateAEncryptionKey(pwd = "123456"){
    const salt = crypto.randomBytes(12)

    const key = await argon2.hash(pwd, {
        type: argon2id,
        salt: salt,
        memoryCost: 65536,
        timeCost: 3,
        parallelism: 4, 
        hashLength: 32,
        raw: true
    })

    const nonce = crypto.randomBytes(12)

    const encryptionSecrets = [
        key,
        salt,
        nonce
    ]

    return encryptionSecrets;
}


async function fileNamesArray(dirPath){
  try {
    
    const entries = await fs.readdir(dirPath);
    const fileNames = entries.map(name =>  dirPath+`/${name}`)

    return fileNames;
  } catch (error) {
    console.error('Error reading directory:', error.message);
    return 0;
  }
}

// await fileNamesArray(STORE_DIR)

function readFilesInChunkFromArrayOfFiles(fileNames, key, nonce){
    fileNames.forEach((pathOfFile) => {
        let readStreamInput =  createReadStream(pathOfFile, "utf8")

        readStreamInput.on("data", (chuck) => {

            const encryptedData = encryptChucks(chuck, key, nonce)

            // console.log(encryptedData)

            
            if (is_dir_exist(STORE_DIR)) {
                const encryptedFilePath = STORE_DIR + "/" + path.basename(pathOfFile) + ".enc" 

                uploadEncryptedDataOnFile(encryptedData, encryptedFilePath)
            } else console.log(`${encryptedFilePath} not found!!!`)
        })

        readStreamInput.on("end", () => {
            console.log(`Finished reading file at ${pathOfFile}.`)
        })
    });

}




function encryptChucks(chuck, key, nonce){
    const cipher = crypto.createCipheriv("aes-256-gcm", key, nonce)

    const encryptedDataBuff = Buffer.concat([
        cipher.update(chuck),
        cipher.final()
    ])

    const encryptedData = Buffer.from(encryptedDataBuff).toString("utf-8")

    return encryptedData;

}

function uploadEncryptedDataOnFile(encryptedData, inputPath){
    try{
        appendFileSync(inputPath, encryptedData)

    }catch(err){
        console.log("Some Error occur", err)
    }
}



// entry point
async function lock(){
    const passwords = await takePasswordOnce()

    const userPassword = checkBothPaswordSame(passwords)

    const [key, salt, nonce] = await generateAEncryptionKey(userPassword)


    const fileNames = await fileNamesArray(STORE_DIR)

    readFilesInChunkFromArrayOfFilesThenEncryptChuckAndAppendToSimilarFileNameInVault(fileNames, key, nonce)

}

lock()