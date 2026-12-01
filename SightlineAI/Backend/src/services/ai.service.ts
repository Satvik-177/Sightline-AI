import { ChatOpenAI } from "@langchain/openai"
import { env } from "../config/env.js"

const model = new ChatOpenAI({
    model:env.OPENAI_MODEL,
    apiKey:env.OPENAI_API_KEY,
    temperature:0.7

})

export async function generateAiResponse(prompt:string):Promise<string>{

    const response = await model.invoke(prompt)

    if(typeof response.content === "string"){
        return response.content
    }

    return response.content
           .filter((block)=>block.type === "string")
           .map((block)=>block.text)
           .join("")

}