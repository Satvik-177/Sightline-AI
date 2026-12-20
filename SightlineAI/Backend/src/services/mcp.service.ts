import { MCPAdapter } from "@langchain/mcp-adapters";
import { logger } from "../utils/logger.js";

const MCP_SERVERS = {

    langchainDocs:{
        url:"https://docs.langchain.com/mcp"
    }
}

let mcpAdapter: MCPAdapter | undefined
export type McpTools = Awaited<ReturnType<MCPAdapter["listTools"]>>

let toolsPromise: Promise<McpTools> | undefined

function getMcpAdapter(): MCPAdapter{

    if(!mcpAdapter){
        mcpAdapter = new MCPAdapter({servers:MCP_SERVERS})
        logger.info("MCP Adapter initialized")
    }

    return mcpAdapter
}

export async function getMcpTools(): Promise<McpTools>{

    if(!toolsPromise){
        toolsPromise = getMcpAdapter()
        .listTools()
        .then((tools)=>{
            logger.info(
                {
                toolCount: tools.length,
                tools: tools.map((tool)=>tool.name)
                },

                "MCP tools discovered successfully"
            )

            return tools
        })

        .catch((error:unknown)=>{
            toolsPromise = undefined;

            logger.error({err:error}, "MCP tool discovery failed")

            throw error
        });
    }

    return toolsPromise
}

export async function initializeMcpService():Promise<void>{

    try{
        const tools = await getMcpTools()

        logger.info(
            {
                toolCount:tools.length,
                toolNames:tools.map((tool)=>tool.name)
            }
        )

    }

    catch(error){

        logger.warn(
            {err:error},
            "MCP initialization failed; normal AI responses remain available"
        )
    }
}


export async function closeMcpAdapter():Promise<void>{

    if(mcpAdapter){

        await mcpAdapter.close()

        mcpAdapter:undefined;
        toolsPromise:undefined;

        logger.info("MCP adter connections closed")
    }
}

